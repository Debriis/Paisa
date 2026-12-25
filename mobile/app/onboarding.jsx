import React, { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme/ThemeContext';
import { api } from '../src/services/api';
import * as storage from '../src/services/storage';
import { useVoice } from '../src/hooks/useVoice';
import { useReducedMotion } from '../src/hooks/useReducedMotion';
import { Muted, Button } from '../src/components/ui';
import Buglu from '../src/components/Buglu';
import { Mic, Sky, Wordmark } from '../src/components/PaisaArt';

const intro = 'Welcome to PAISA, where you can track and manage your expenses. I’m Buglu, your AI assistant.';
const questions = [
  ['monthly_income', 'Monthly allowance', 'How much do you usually get each month?'],
  ['next_income_date', 'Next allowance', 'When do you expect your next allowance?'],
  ['current_balance', 'Current balance', 'How much do you have right now, including cash and UPI?', 'Include cash and UPI. This is your balance, not new income.'],
  ['fixed_expenses', 'Essentials', 'How much do you still need for rent and bills?', 'Leave out anything you’ve already paid.'],
  ['food', 'Food', 'How much do you plan to spend on food?'],
  ['travel', 'Travel', 'How much do you plan to spend on travel?'],
  ['fun', 'Fun', 'How much would you like for outings and shopping?'],
  ['savings_target', 'Savings', 'How much do you want to set aside for savings?'],
  ['daily_limit', 'Daily limit', 'How much would you like to spend per day?', 'Include food, travel and fun. Enter zero for no personal limit.'],
];
const money = v => '₹' + Number(v).toLocaleString('en-IN');
const dateKey = 'next_income_date';

function Wave({ active }) {
  const reduced = useReducedMotion();
  const [height] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!active || reduced) { height.setValue(1); return; }
    const animation = Animated.loop(Animated.sequence([.55, 1.25].map(toValue =>
      Animated.timing(height, { toValue, duration: 520, useNativeDriver: true }))));
    animation.start();
    return () => animation.stop();
  }, [active, reduced, height]);
  return <Animated.View style={{ width: '100%', transform: [{ scaleY: height }] }}>
    <Svg width="100%" height="58" viewBox="0 0 340 58">
      <Path fill="#7ed8ff" opacity=".55" d="M0 29Q48 0 95 28T190 29T340 29Q270 53 205 29T100 29T0 29"/>
      <Path fill="#55d9bf" opacity=".57" d="M0 29Q56 55 117 26T232 29T340 29Q295 1 237 29T124 29T0 29"/>
    </Svg>
  </Animated.View>;
}

const first = intro + ' How are you doing? Let’s start with your allowance. ' + questions[0][2];
const review = 'Here’s your plan. You can change any answer before we create your jars.';
const promptFor = index => questions[index]?.[2] || review;

export default function Onboarding() {
  const router = useRouter();
  const { theme } = useTheme();
  const scroll = useRef(null);
  const [answers, setAnswers] = useState({});
  const [messages, setMessages] = useState([]);
  const [draftKey, setDraftKey] = useState('');
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [available, setAvailable] = useState(false);
  const [edit, setEdit] = useState(null);
  const [language, setLanguage] = useState('en-IN');
  const missing = questions.findIndex(([field]) => answers[field] == null);
  const step = edit ?? missing;
  const question = questions[step];
  const voice = useVoice(text => send(text));
  const last = messages.at(-1);

  useEffect(() => {
    let active = true;
    async function load() {
      const { profile } = await api.profile();
      if (!active) return;
      if (profile.onboarding_complete) return router.replace('/(tabs)');
      const key = 'paisa_setup_' + profile.user_id;
      const [status, saved, code] = await Promise.all([
        api.agentStatus().catch(() => ({ aiEnabled: false })),
        storage.getItem(key), storage.getItem('paisa_language'),
      ]);
      if (!active) return;
      const draft = JSON.parse(saved || '{}');
      const index = questions.findIndex(([field]) => draft[field] == null);
      setAvailable(status.aiEnabled);
      setLanguage(code || 'en-IN');
      setAnswers(draft);
      setDraftKey(key);
      setMessages([{ text: Object.keys(draft).length ? 'Welcome back. ' + promptFor(index) : first }]);
    }
    load().catch(e => setError(e.message));
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (last && !last.user && available && !muted) voice.speak(last.text, last.language || 'en-IN');
  }, [last, available, muted]);

  async function send(raw) {
    const message = raw.trim();
    if (!question || !message || busy || !draftKey) return;
    voice.stop();
    setBusy(true);
    setError('');
    setInput('');
    setMessages(history => [...history, { user: true, text: message, index: step }]);
    const next = questions.findIndex(([key], i) => i !== step && answers[key] == null);
    try {
      const result = await api.onboardingTurn({
        field: question[0], message,
        question: promptFor(next), language,
      });
      let reply = result.reply;
      if (result.value != null) {
        const draft = { ...answers, [question[0]]: result.value };
        await storage.setItem(draftKey, JSON.stringify(draft));
        setAnswers(draft);
        setEdit(null);
        const value = question[0] === dateKey ? result.value : money(result.value);
        reply ||= 'Got it, ' + value + '. ' + promptFor(next);
      } else {
        reply ||= question[0] === dateKey ? 'Could you give me a future date in YYYY-MM-DD format?' : 'How much is that in rupees? You can enter zero if you don’t need this jar.';
        setInput(message);
      }
      setMessages(history => [...history, { text: reply, language: result.reply ? language : 'en-IN' }]);
    } catch (e) {
      setInput(message);
      setError(e.message);
    } finally { setBusy(false); }
  }

  function correct(index) {
    voice.stop();
    setEdit(index);
    setInput(answers[questions[index][0]] || '');
    setError('');
    setMessages(history => [...history, { text: 'Let’s update that. ' + promptFor(index) }]);
  }

  const cents = key => Math.round(Number(answers[key]) * 100);
  const remaining = (cents('current_balance') - ['fixed_expenses', 'savings_target', 'food', 'travel', 'fun']
    .reduce((total, key) => total + cents(key), 0)) / 100;
  async function confirm() {
    setBusy(true);
    voice.stop();
    try {
      await api.onboarding(answers);
      await storage.removeItem(draftKey);
      router.replace('/(tabs)');
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Sky/>
    <View style={{ width: '100%', maxWidth: 520, flex: 1, alignSelf: 'center', paddingHorizontal: 18, paddingBottom: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10 }}>
        <Wordmark/>
        {available && <Pressable hitSlop={10} onPress={() => { voice.stop(); setMuted(!muted); }}>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>{muted ? 'Voice off' : 'Mute voice'}</Text>
        </Pressable>}
      </View>
      <View style={{ alignItems: 'center' }}>
        <Buglu size={146} state={voice.recording ? 'listening' : voice.playing ? 'speaking' : busy || voice.busy ? 'thinking' : 'idle'}/>
        <Wave active={voice.playing || voice.recording || busy || voice.busy}/>
      </View>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ gap: 12, paddingVertical: 12 }}
        keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {messages.map((message, i) => <Pressable key={i} disabled={busy || voice.recording || voice.busy || !message.user}
          onPress={() => correct(message.index)}
          style={{ alignSelf: message.user ? 'flex-end' : 'flex-start', maxWidth: '91%', padding: 14, borderRadius: 22,
            backgroundColor: message.user ? theme.primary : theme.surface }}>
          <Text selectable={!message.user} style={{ color: message.user ? theme.primaryText : theme.text, fontSize: 17, lineHeight: 25 }}>{message.text}</Text>
          {message.user && <Text style={{ color: theme.primaryText, fontSize: 12, marginTop: 4 }}>Edit</Text>}
        </Pressable>)}
        {busy && <Muted>Buglu is thinking…</Muted>}
        {!question && !!draftKey && <View style={{ backgroundColor: theme.surface, padding: 16, borderRadius: 22, gap: 12 }}>
          {questions.map(([key, label], i) => <Pressable key={key} disabled={busy} onPress={() => correct(i)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
            <Text style={{ color: theme.text, fontWeight: '600' }}>{label}</Text>
            <Text style={{ color: theme.primary }}>{key === dateKey ? answers[key] : money(answers[key])} · Edit</Text>
          </Pressable>)}
          <Muted>{remaining < 0 ? 'Your plan exceeds your balance by ' + money(-remaining) + '. Edit a value to make it fit.' : money(remaining) + ' left after planned spending and savings.'}</Muted>
          <Button title="Confirm my plan" disabled={busy || remaining < 0} onPress={confirm}/>
        </View>}
      </ScrollView>
      {!!(error || voice.error) && <Muted>{error || voice.error}</Muted>}
      {question && <View style={{ gap: 8 }}>
        <Muted>{voice.recording ? 'Listening. Tap the mic to send.' : voice.busy ? 'Transcribing…' : !available ? 'Voice unavailable. Type your reply.' : question[3] || 'Speak or type your reply. Enter zero to skip a jar.'}</Muted>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput accessibilityLabel={question[1]} value={input} onChangeText={setInput}
            editable={!busy && !voice.recording && !voice.busy} onSubmitEditing={() => send(input)}
            placeholder={question[0] === dateKey ? 'YYYY-MM-DD' : 'Message Buglu'} placeholderTextColor={theme.muted}
            style={{ flex: 1, backgroundColor: theme.surface, color: theme.text, borderRadius: 28, paddingHorizontal: 16, height: 52, fontSize: 16 }}/>
          {!!input.trim() && <Button title="Send" disabled={busy || voice.recording || voice.busy} onPress={() => send(input)}/>}
          <Mic size={54} recording={voice.recording} disabled={!available || busy || voice.busy || !draftKey} onPress={() => voice.microphone(language)}/>
        </View>
      </View>}
    </View>
  </KeyboardAvoidingView>;
}
