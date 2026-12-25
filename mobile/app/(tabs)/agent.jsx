import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Alert, useWindowDimensions } from 'react-native';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Card, Heading, Muted, Button, Input, Screen, Badge, EmptyState, Chip } from '../../src/components/ui';
import Buglu from '../../src/components/Buglu';
import { useVoice } from '../../src/hooks/useVoice';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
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
  const [history, setHistory] = useState([]);
  const voice = useVoice(setMessage);
  const { mic } = useLocalSearchParams();
  const lastTap = useRef(null);
  useEffect(() => {
    if (mic && lastTap.current !== mic && !loading && !voice.busy) {
      lastTap.current = mic;
      voice.microphone();
    }
  }, [mic, loading, voice.busy]);
  useFocusEffect(useCallback(() => {
    api.agentHistory().then(setHistory).catch(e => Alert.alert('Conversation history', e.message));
    return voice.stop;
  }, []));
  async function send(confirmed = false, input = message) {
    if (!confirmed && !input.trim()) return;
    setLoading(true);
    try {
      const r = await api.agentChat(input, confirmed, pending, await storage.getItem('paisa_language'));
      setHistory(h => [...h, { question: confirmed ? 'Confirm' : input, answer: r.reply }]);
      setReply(r.reply); setPending(r.pendingConfirmation || null); setMessage('');
      voice.stop();
    } catch (e) { Alert.alert('Assistant', e.message); }
    finally { setLoading(false); }
  }

  const busy = loading || voice.busy;
  const transcribing = voice.busy && !voice.recording;
  const listen = () => voice.playing ? voice.stop() : storage.getItem('paisa_language').then(code => voice.speak(reply, code || 'en-IN'));
  return (
    <Screen>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 16, marginBottom: spacing.xl }}>
        <Buglu size={wide ? 150 : 118} state={voice.recording ? 'listening' : voice.playing ? 'speaking' : busy ? 'thinking' : 'idle'}/>
        <View style={{ flex: 1, alignItems: wide ? 'flex-start' : 'center' }}>

          <Heading size="display" style={{ marginTop: 8, textAlign: wide ? 'left' : 'center' }}>Talk to Buglu</Heading>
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

                <View style={{ flex: 1, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radii.lg, borderBottomLeftRadius: 6 }}>
                  <Text selectable style={{ color: theme.text, fontSize: 14, lineHeight: 21 }}>{turn.answer}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        <View style={{ flex: wide ? 0.85 : undefined, width: '100%', gap: spacing.md }}>
          <Card style={{ borderRadius: radii.xl, padding: wide ? 22 : 16, borderTopWidth: 3, borderTopColor: jellyColors.ai.base }}>
            <Heading size="h2">{voice.recording ? 'Listening…' : transcribing ? 'Transcribing…' : 'Your message'}</Heading>
            <Muted style={{ marginTop: 4, marginBottom: spacing.md }}>{voice.recording ? 'Speak clearly. Tap again to review your transcript.' : 'Write a message or record your voice.'}</Muted>
            {!!voice.error && <Muted>{voice.error}</Muted>}
            <Input label="Message" value={message} onChangeText={setMessage} placeholder="Can I afford ₹2,500 headphones?" multiline />
            <Button title={loading ? 'Thinking…' : 'Send message'} onPress={() => send(false)} disabled={busy || voice.recording || !message.trim()} />
            <Button title={voice.recording ? 'Review transcript' : transcribing ? 'Transcribing…' : 'Record voice message'} variant="secondary" onPress={() => voice.microphone()} disabled={loading || transcribing} style={{ marginTop: 8 }} />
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

                <View style={{ flex: 1 }}>
                  <Muted style={{ fontWeight: '700' }}>SPOKEN REPLY</Muted>
                  <Muted style={{ marginTop: 2 }}>{voice.playing ? 'Playing audio…' : 'Listen to PAISA read the answer.'}</Muted>
                </View>
              </View>
              <Button title={voice.playing ? 'Stop playback' : 'Listen to reply'} onPress={listen} disabled={loading} style={{ marginTop: 10 }} />

            </Card>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
