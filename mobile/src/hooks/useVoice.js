import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { api } from '../services/api';
import * as storage from '../services/storage';

export function useVoice(onTranscript) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recording = useAudioRecorderState(recorder);
  const player = useAudioPlayer(null);
  const playback = useAudioPlayerStatus(player);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const active = useRef(false);

  function stop() {
    request.current++;
    player.pause();
    if (active.current) {
      active.current = false;
      recorder.stop().catch(() => {});
      setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
  }

  useEffect(() => () => { request.current++; }, []);

  async function speak(text, language = 'en-IN') {
    stop();
    const id = request.current;
    setError('');
    try {
      const result = await api.speak(text, language);
      if (id !== request.current) return;
      const audio = result.audios?.[0];
      if (!audio) throw new Error('No audio returned');
      let uri = 'data:audio/wav;base64,' + audio;
      if (Platform.OS !== 'web') {
        const { File, Paths } = require('expo-file-system');
        const file = new File(Paths.cache, 'paisa-reply.wav');
        file.write(audio, { encoding: 'base64' });
        uri = file.uri;
      }
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (id !== request.current) return;
      player.replace(uri);
      player.play();
    } catch {
      if (id === request.current) setError('Voice playback is unavailable. You can continue with text.');
    }
  }

  async function microphone(language) {
    if (busy) return;
    setBusy(true);
    setError('');
    const id = ++request.current;
    try {
      if (!active.current) {
        player.pause();
        if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) throw new Error('Allow microphone access or type your answer.');
        if (id !== request.current) return;
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        if (id !== request.current) return;
        recorder.record();
        active.current = true;
        return;
      }
      active.current = false;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const body = new FormData();
      const web = Platform.OS === 'web';
      const file = web ? await (await fetch(recorder.uri)).blob() : new (require('expo-file-system').File)(recorder.uri);
      if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('Record a shorter, nonempty message.');
      if (web) body.append('audio', file, 'message.webm');
      else body.append('audio', { uri: file.uri, name: 'message.m4a', type: 'audio/mp4' });
      body.append('language_code', language || await storage.getItem('paisa_language') || 'en-IN');
      const result = await api.transcribe(body);
      if (!result.transcript?.trim()) throw new Error('No speech recognized. Try again.');
      if (id === request.current) onTranscript(result.transcript);
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return { recording: recording.isRecording, playing: playback.playing, busy, error, microphone, speak, stop };
}
