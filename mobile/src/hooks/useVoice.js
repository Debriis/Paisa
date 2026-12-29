import { useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioRecorder } from 'expo-audio';
import { api } from '../services/api';
import * as storage from '../services/storage';

const recordingOptions = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };
const idle = { recording: false, playing: false, busy: false, handsFree: false, error: '' };

// Serialize native prepare/stop/replace operations while letting a new turn cancel
// network work immediately. A late transcript must never answer a different question.
function createSession(recorder, player, update) {
  let deliver;
  let turn = 0;
  let phase = 'idle';
  let listeningEnabled = false;
  let language;
  let prepared = false;
  let mounted = false;
  let queue = Promise.resolve();
  let monitor;
  let replyFile;
  let playbackSubscription;

  function native(operation) {
    const result = queue.then(operation);
    queue = result.catch(() => {});
    return result;
  }
  function publish(next, error = '') {
    phase = next;
    if (mounted) update({
      recording: next === 'listening', playing: next === 'speaking',
      busy: ['starting', 'transcribing', 'loading'].includes(next), handsFree: listeningEnabled, error,
    });
  }
  function clearWatch() {
    clearInterval(monitor);
    playbackSubscription?.remove();
    playbackSubscription = null;
  }
  async function endRecording() {
    if (!prepared) return;
    prepared = false;
    try { await recorder.stop(); }
    finally { await setAudioModeAsync({ allowsRecording: false }); }
  }
  function removeRecording(uri) {
    if (!uri) return;
    try {
      if (Platform.OS === 'web') URL.revokeObjectURL(uri);
      else new (require('expo-file-system').File)(uri).delete();
    } catch { /* Expo may already have released its cache file. */ }
  }
  function interrupt() {
    ++turn;
    clearWatch();
    publish('idle');
    try { player.pause(); } catch { /* Player can be released at unmount. */ }
    return native(async () => {
      if (!prepared) return;
      await endRecording();
      removeRecording(recorder.uri);
    }).catch(() => {});
  }
  function stop() {
    listeningEnabled = false;
    return interrupt();
  }
  function fail(id, message) {
    if (id !== turn) return;
    stop();
    publish('idle', message);
  }

  async function finish() {
    if (phase !== 'listening') return;
    const id = turn;
    clearWatch();
    publish('transcribing');
    let uri;
    try {
      uri = await native(async () => { await endRecording(); return recorder.uri; });
      if (id !== turn) return;
      const web = Platform.OS === 'web';
      const file = web ? await (await fetch(uri)).blob() : new (require('expo-file-system').File)(uri);
      if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('Try a shorter recording.');
      const body = new FormData();
      if (web) body.append('audio', file, file.type.includes('mp4') ? 'answer.mp4' : 'answer.webm');
      else body.append('audio', { uri, name: 'answer.m4a', type: 'audio/mp4' });
      body.append('language_code', language || await storage.getItem('paisa_language') || 'en-IN');
      const result = await api.transcribe(body);
      if (id !== turn) return;
      if (!result.transcript?.trim()) throw new Error('I didn’t hear an answer. Tap the mic to try again.');
      publish('idle');
      await deliver(result.transcript.trim());
    } catch (e) { fail(id, e.message); }
    finally { removeRecording(uri); }
  }

  async function listen(code, handsFree = listeningEnabled) {
    language = code || language;
    listeningEnabled = handsFree;
    const cleanup = interrupt();
    const id = turn;
    publish('starting');
    try {
      await cleanup;
      if (id !== turn) return;
      if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) throw new Error('Allow microphone access or type your answer.');
      if (id !== turn) return;
      await native(async () => {
        if (id !== turn) return;
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        try { await recorder.prepareToRecordAsync(); }
        catch (error) {
          await setAudioModeAsync({ allowsRecording: false });
          throw error;
        }
        prepared = true;
        if (id === turn) recorder.record();
      });
      if (id !== turn) return;
      publish('listening');
      const start = Date.now();
      let lastVoice = 0;
      let loudFrames = 0;
      monitor = setInterval(() => {
        if (id !== turn) return;
        try {
          const { metering } = recorder.getStatus();
          const now = Date.now();
          if (Number.isFinite(metering) && metering > -46) {
            loudFrames++;
            lastVoice = now;
          }
          if (handsFree && loudFrames >= 2 && now - lastVoice > 1450) finish();
          else if (now - start >= 55000) finish();
          else if (handsFree && !lastVoice && now - start >= 12000 && Number.isFinite(metering)) {
            fail(id, 'I didn’t hear an answer. Tap the mic when you’re ready.');
          }
        } catch { fail(id, 'Recording stopped. Tap the mic to try again.'); }
      }, 160);
    } catch (e) { fail(id, e.message); }
  }

  async function speak(text, code = 'en-IN') {
    const cleanup = interrupt();
    const id = turn;
    publish('loading');
    try {
      await cleanup;
      if (id !== turn) return;
      const result = await api.speak(text, code);
      if (id !== turn) return;
      const audio = result.audios?.[0];
      if (!audio) throw new Error('No audio returned.');
      await native(async () => {
        if (id !== turn) return;
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        if (id !== turn) return;
        let uri = 'data:audio/wav;base64,' + audio;
        if (Platform.OS !== 'web') {
          const { File, Paths } = require('expo-file-system');
          if (replyFile?.exists) replyFile.delete();
          replyFile = new File(Paths.cache, 'buglu-' + Date.now() + '-' + id + '.wav');
          await replyFile.write(audio, { encoding: 'base64' });
          uri = replyFile.uri;
        }
        if (id !== turn) return;
        player.replace(uri);
        playbackSubscription = player.addListener('playbackStatusUpdate', status => {
          if (id !== turn) return;
          if (status.didJustFinish) {
            clearWatch();
            publish('idle');
            if (listeningEnabled) listen(language, true);
          } else if (status.playing && phase !== 'speaking') {
            clearTimeout(monitor);
            publish('speaking');
          }
        });
        monitor = setTimeout(() => fail(id, 'Could not start playback. Tap to retry or type your answer.'), 15000);
        player.play();
      });
    } catch { fail(id, 'Voice playback is unavailable. You can continue with text.'); }
  }
  return {
    speak, stop, interrupt,
    startConversation: code => listen(code, true),
    microphone: code => phase === 'listening' ? finish() : listen(code),
    onTranscript(callback) { deliver = callback; },
    mount() { mounted = true; },
    dispose() {
      mounted = false;
      stop();
      if (replyFile?.exists) { try { replyFile.delete(); } catch { /* best effort */ } }
    },
  };
}

export function useVoice(onTranscript) {
  const recorder = useAudioRecorder(recordingOptions);
  const player = useAudioPlayer(null);
  const [state, setState] = useState(idle);
  const session = useMemo(() => createSession(recorder, player, setState), [recorder, player]);
  useEffect(() => { session.onTranscript(onTranscript); }, [session, onTranscript]);
  useEffect(() => {
    session.mount();
    const sub = AppState.addEventListener('change', s => { if (s === 'background') session.stop(); });
    return () => { sub.remove(); session.dispose(); };
  }, [session]);
  return { ...state, speak: session.speak, microphone: session.microphone, stop: session.stop,
    interrupt: session.interrupt, startConversation: session.startConversation };
}
