import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Alert, Platform, useWindowDimensions } from 'react-native';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Card, Heading, Muted, Button, Input, Spacer, Screen, Badge, SectionHeader, EmptyState, Chip } from '../../src/components/ui';
import JellyMascot from '../../src/components/JellyMascot';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as storage from '../../src/services/storage';
import { jellyColors, radii, spacing } from '../../src/theme/tokens';

const SUGGESTIONS = ['Can I afford ₹2,500 headphones?', 'How much did I spend this week?', 'Add ₹450 at Swiggy', 'How is my savings going?'];

export default function Agent() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [history, setHistory] = useState([]);
  const [spoken, setSpoken] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recording = useAudioRecorderState(recorder);
  const player = useAudioPlayer(null);
  const playback = useAudioPlayerStatus(player);

  useEffect(() => {
    api.agentHistory().then(setHistory).catch(e => Alert.alert('Conversation history', e.message));
  }, []);

  useEffect(() => () => { if (audioUrl && Platform.OS === 'web') URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  async function send(confirmed = false, input = message) {
    if (!confirmed && !input.trim()) return;
    setLoading(true);
    try {
      const r = await api.agentChat(input, confirmed, pending, await storage.getItem('paisa_language'));
      setHistory(h => [...h, { question: confirmed ? 'Confirm' : input, answer: r.reply }]);
      setReply(r.reply); setPending(r.pendingConfirmation || null); setMessage('');
      player.pause(); setSpoken('');
    } catch (e) { Alert.alert('Assistant', e.message); }
    finally { setLoading(false); }
  }

  async function microphone() {
    setLoading(true);
    try {
      if (!recording.isRecording) {
        if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) throw new Error('Allow microphone access, or type your message.');
        player.pause();
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
      } else {
        setTranscribing(true);
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const body = new FormData();
        if (Platform.OS === 'web') {
          const response = await fetch(recorder.uri);
          const blob = await response.blob();
          if (!blob.size || blob.size > 25 * 1024 * 1024) throw new Error('Record a shorter, nonempty message.');
          body.append('audio', blob, 'message.m4a');
        } else {
          const { File } = require('expo-file-system');
          const file = new File(recorder.uri);
          if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('Record a shorter, nonempty message.');
          body.append('audio', { uri: file.uri, name: 'message.m4a', type: 'audio/mp4' });
        }
        body.append('language_code', (await storage.getItem('paisa_language')) || 'en-IN');
        const result = await api.transcribe(body);
        setTranscribing(false);
        if (!result.transcript?.trim()) throw new Error('No speech recognized. Try again.');
        setMessage(result.transcript);
      }
    } catch (e) { setTranscribing(false); Alert.alert('Recording', e.message); }
    finally { setLoading(false); }
  }

  async function listen() {
    setLoading(true);
    try {
      if (playback.playing) { player.pause(); return; }
      if (spoken !== reply) {
        const data = await api.speak(reply, (await storage.getItem('paisa_language')) || 'en-IN');
        if (!data.audios?.[0]) throw new Error('No audio returned');
        if (Platform.OS === 'web') {
          if (audioUrl) URL.revokeObjectURL(audioUrl);
          const binary = atob(data.audios[0]);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          const blob = new Blob([bytes], { type: 'audio/wav' });
          const url = URL.createObjectURL(blob);
          setAudioUrl(url);
          player.replace(url); setSpoken(reply);
        } else {
          const { File, Paths } = require('expo-file-system');
          const file = new File(Paths.cache, 'paisa-reply.wav');
          await file.write(data.audios[0], { encoding: 'base64' });
          player.replace(file.uri); setSpoken(reply);
        }
      }
      player.play();
    } catch (e) { Alert.alert('Playback', e.message); }
    finally { setLoading(false); }
  }

  const busy = loading || transcribing;

  return (
    <Screen>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 16, marginBottom: spacing.xl }}>
        <JellyMascot size={wide ? 150 : 118} color="ai" state={recording.isRecording ? "listening" : playback.playing ? "speaking" : busy ? "thinking" : "idle"} mood={recording.isRecording ? 'happy' : busy ? 'thinking' : 'idle'} active={busy || recording.isRecording} />
        <View style={{ flex: 1, alignItems: wide ? 'flex-start' : 'center' }}>
          <Badge label="JELLY 01 · AI ASSISTANT" tone="accent" />
          <Heading size="display" style={{ marginTop: 8, textAlign: wide ? 'left' : 'center' }}>Ask your money anything.</Heading>
          <Muted style={{ marginTop: 6, textAlign: wide ? 'left' : 'center', fontSize: 14 }}>Choose your conversation language in Settings. PAISA uses your real recorded data and asks before changing anything.</Muted>
        </View>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 1.15 : undefined, width: '100%' }}>
          {history.length === 0 ? <EmptyState title="Start a conversation" body="Try a suggestion below or ask about your balance, spending or savings." /> : history.map((turn, i) => (
            <View key={i} style={{ marginBottom: spacing.md }}>
              <View style={{ alignSelf: 'flex-end', maxWidth: '86%', backgroundColor: theme.primary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.lg, borderBottomRightRadius: 6, marginBottom: 8 }}>
                <Text style={{ color: theme.primaryText, fontSize: 14, lineHeight: 20 }}>{turn.question}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', maxWidth: '92%' }}>
                <JellyMascot size={42} color="ai" floating={false} showFace />
                <View style={{ flex: 1, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radii.lg, borderBottomLeftRadius: 6 }}>
                  <Text selectable style={{ color: theme.text, fontSize: 14, lineHeight: 21 }}>{turn.answer}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        <View style={{ flex: wide ? 0.85 : undefined, width: '100%', gap: spacing.md }}>
          <Card style={{ borderRadius: radii.xl, padding: wide ? 22 : 16, borderTopWidth: 3, borderTopColor: jellyColors.ai.base }}>
            <Heading size="h2">{recording.isRecording ? 'Listening…' : transcribing ? 'Transcribing…' : 'Your message'}</Heading>
            <Muted style={{ marginTop: 4, marginBottom: spacing.md }}>{recording.isRecording ? 'Speak clearly. Tap again to review your transcript.' : 'Write a message or record your voice.'}</Muted>
            <Input label="Message" value={message} onChangeText={setMessage} placeholder="Can I afford ₹2,500 headphones?" multiline />
            <Button title={loading ? 'Thinking…' : 'Send message'} onPress={() => send(false)} disabled={busy || recording.isRecording || !message.trim()} />
            <Button title={recording.isRecording ? 'Review transcript' : transcribing ? 'Transcribing…' : 'Record voice message'} variant="secondary" onPress={microphone} disabled={loading || transcribing} style={{ marginTop: 8 }} />
            {busy ? <Muted style={{ marginTop: 8, textAlign: 'center' }}>{transcribing ? 'Turning your voice into text…' : 'PAISA is checking your numbers…'}</Muted> : null}
          </Card>

          <Card style={{ borderRadius: radii.xl }}>
            <Muted style={{ fontWeight: '700', marginBottom: 8 }}>TRY ASKING</Muted>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTIONS.map(s => <Chip key={s} label={s} active={false} onPress={() => setMessage(s)} />)}
            </View>
          </Card>

          {pending ? (
            <Card style={{ borderRadius: radii.xl, borderColor: theme.warning, borderWidth: 1.5 }}>
              <Badge label="CONFIRMATION REQUIRED" tone="warning" />
              <Text style={{ color: theme.text, marginTop: 8, fontSize: 14, lineHeight: 20 }}>{pending.summary}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Button title="Confirm" onPress={() => send(true)} disabled={loading} style={{ flex: 1 }} />
                <Button title="Cancel" variant="secondary" onPress={() => setPending(null)} style={{ flex: 1 }} />
              </View>
            </Card>
          ) : null}

          {reply ? (
            <Card style={{ borderRadius: radii.xl }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <JellyMascot size={58} color="ai" mood={playback.playing ? 'happy' : 'idle'} floating={false} />
                <View style={{ flex: 1 }}>
                  <Muted style={{ fontWeight: '700' }}>SPOKEN REPLY</Muted>
                  <Muted style={{ marginTop: 2 }}>{playback.playing ? 'Playing audio…' : 'Listen to PAISA read the answer.'}</Muted>
                </View>
              </View>
              <Button title={playback.playing ? 'Pause' : 'Listen to reply'} onPress={listen} disabled={loading} style={{ marginTop: 10 }} />
              {!!spoken ? <Button title="Stop playback" variant="secondary" onPress={() => { player.pause(); player.seekTo(0); }} style={{ marginTop: 8 }} /> : null}
            </Card>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
