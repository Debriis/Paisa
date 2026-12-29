import React, { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../src/theme/ThemeContext';
import { api } from '../src/services/api';
import * as storage from '../src/services/storage';
import { useVoice } from '../src/hooks/useVoice';
import { useReducedMotion } from '../src/hooks/useReducedMotion';
import { Button } from '../src/components/ui';
import Buglu from '../src/components/Buglu';
import { Mic, Wordmark } from '../src/components/PaisaArt';

const greeting = 'Hi, hello, this is Buglu, welcome to the app. We will manage your expenses.';
const questions = [
  ['monthly_income', 'Monthly allowance', 'How much allowance do you usually get each month?'],
  ['current_balance', 'Current balance', 'And how much do you have right now, including cash and UPI?'],
  ['next_income_date', 'Next allowance', 'When do you expect your next allowance?'],
  ['rent', 'Rent', 'Let’s split up your budget. How much rent or hostel fee do you still need to cover before then?'],
  ['groceries', 'Groceries', 'What’s your estimate for groceries until your next allowance?'],
  ['electricity', 'Electricity', 'How much will you need for electricity?'],
  ['other_essentials', 'Other essentials', 'Any other essential bills? What amount should we set aside for them?'],
  ['food', 'Food', 'Outside groceries, how much would you like for mess meals, snacks or eating out?'],
  ['travel', 'Travel', 'What should we plan for getting to class and travelling home?'],
  ['fun', 'Fun', 'How much would you like to leave for outings and other fun plans?'],
  ['savings_target', 'Savings goal', 'What amount would you like to save this cycle?'],
  ['savings_floor', 'Savings minimum', 'And in a tight month, what’s the least you want to protect for savings?'],
  ['daily_limit', 'Daily limit', 'What daily spending limit feels right, including food, travel and fun? Enter zero for no personal limit.'],
];
const dateKey = 'next_income_date';
const reviewPrompt = 'Here’s your student plan. Does this split feel right?';
const firstCaption = greeting + ' ' + questions[0][2];
const rupees = value => '₹' + Number(value).toLocaleString('en-IN');
const promptFor = index => questions[index]?.[2] || reviewPrompt;
const languages = {
  'en-IN': 'English', 'te-IN': 'తెలుగు', 'hi-IN': 'हिन्दी', 'ta-IN': 'தமிழ்',
  'bn-IN': 'বাংলা', 'gu-IN': 'ગુજરાતી', 'kn-IN': 'ಕನ್ನಡ', 'ml-IN': 'മലയാളം',
  'mr-IN': 'मराठी', 'od-IN': 'ଓଡ଼ିଆ', 'pa-IN': 'ਪੰਜਾਬੀ',
};

function Stage({ dark }) {
  return <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 400 850"
    preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
    <Defs>
      <LinearGradient id="stage" x1="0.08" y1="0" x2="0.86" y2="1">
        <Stop stopColor={dark ? '#172c50' : '#cee9ff'}/><Stop offset="0.56" stopColor={dark ? '#16364a' : '#e5f7ff'}/>
        <Stop offset="1" stopColor={dark ? '#161f41' : '#e8ebff'}/>
      </LinearGradient>
      <RadialGradient id="mint"><Stop stopColor={dark ? '#22827d' : '#b0f5dc'} stopOpacity="0.83"/><Stop offset="1" stopColor="#7fe8ce" stopOpacity="0"/></RadialGradient>
    </Defs>
    <Rect width="400" height="850" fill="url(#stage)"/>
    <Ellipse cx="360" cy="100" rx="230" ry="230" fill="url(#mint)"/>
    <Path d="M0 92C106 24 175 147 270 57Q343 -2 400 21V0H0Z" fill="#fff" opacity={dark ? .035 : .24}/>
    <Path d="M0 792C124 761 141 891 289 824Q360 783 400 785V850H0Z" fill="#fff" opacity={dark ? .035 : .31}/>
  </Svg>;
}

function Wave({ active }) {
  const reduced = useReducedMotion();
  const [height] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!active || reduced) { height.setValue(1); return; }
    const animation = Animated.loop(Animated.sequence([.55, 1.3].map(toValue =>
      Animated.timing(height, { toValue, duration: 550, useNativeDriver: Platform.OS !== 'web' }))));
    animation.start();
    return () => animation.stop();
  }, [active, reduced, height]);
  return <Animated.View style={{ width: '90%', maxWidth: 370, transform: [{ scaleY: height }] }}>
    <Svg width="100%" height="42" viewBox="0 0 340 56">
      <Defs><LinearGradient id="ribbon"><Stop stopColor="#70f2dd" stopOpacity="0"/><Stop offset="0.24" stopColor="#4ad7c6"/><Stop offset="0.62" stopColor="#81dcff"/><Stop offset="1" stopColor="#87d3ff" stopOpacity="0"/></LinearGradient></Defs>
      <Path fill="url(#ribbon)" opacity=".8" d="M0 29Q48 0 95 28T190 29T340 29Q270 53 205 29T100 29T0 29"/>
      <Path fill="url(#ribbon)" opacity=".68" d="M0 29Q56 55 117 26T232 29T340 29Q295 1 237 29T124 29T0 29"/>
    </Svg>
  </Animated.View>;
}

function loadAnswers(raw) {
  const saved = JSON.parse(raw || '{}');
  return Object.fromEntries(questions.filter(([key]) => typeof saved?.[key] === 'string' || typeof saved?.[key] === 'number')
    .map(([key]) => [key, String(saved[key])]));
}

export default function Onboarding() {
  const router = useRouter();
  const { theme, mode } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [answers, setAnswers] = useState({});
  const [draftKey, setDraftKey] = useState('');
  const [caption, setCaption] = useState(null);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [muted, setMuted] = useState(false);
  const [available, setAvailable] = useState(false);
  const [edit, setEdit] = useState(null);
  const [language, setLanguage] = useState('en-IN');
  const [choosingLanguage, setChoosingLanguage] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const completed = questions.filter(([key]) => answers[key] != null).length;
  const missing = questions.findIndex(([field]) => answers[field] == null);
  const step = edit ?? missing;
  const question = questions[step];
  const voice = useVoice(text => send(text, true));
  const lastSpoken = useRef(null);
  const cents = key => Math.round(Number(answers[key] || 0) * 100);
  const remaining = (cents('current_balance') - ['rent','groceries','electricity','other_essentials','savings_target','food','travel','fun']
    .reduce((total, key) => total + cents(key), 0)) / 100;
  const minimumTooHigh = cents('savings_floor') > cents('savings_target');
  const monthlyShortfall = (['rent','groceries','electricity','other_essentials','savings_target']
    .reduce((total, key) => total + cents(key), 0) - cents('monthly_income')) / 100;
  const reviewIssue = minimumTooHigh ? 'Your minimum savings is higher than your goal. Which amount would you like to change?'
    : remaining < 0 ? 'Your plan exceeds your current balance by ' + rupees(-remaining) + '. Edit an estimate to make it fit.'
    : monthlyShortfall > 0 ? 'Essentials and savings exceed your monthly allowance by ' + rupees(monthlyShortfall) + '. Edit your plan to continue.'
    : '';
  const lock = busy || voice.busy || voice.recording;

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
      const draft = loadAnswers(saved);
      const index = questions.findIndex(([field]) => draft[field] == null);
      setAvailable(status.aiEnabled);
      setLanguage(languages[code] ? code : 'en-IN');
      setAnswers(draft);
      setDraftKey(key);
      setCaption({ text: Object.keys(draft).length ? 'Welcome back. ' + promptFor(index) : firstCaption, language: 'en-IN' });
    }
    load().catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [router, attempt]);

  useEffect(() => {
    if (!caption || !available || muted || lastSpoken.current === caption) return;
    lastSpoken.current = caption;
    voice.speak(caption.text, caption.language);
  }, [caption, available, muted, voice]);

  async function send(raw, spoken = false) {
    const message = raw.trim();
    if (!question || !message || submitting.current || !draftKey) return;
    submitting.current = true;
    voice.interrupt();
    setBusy(true);
    setError('');
    if (!spoken) setInput('');
    const next = questions.findIndex(([key], i) => i !== step && answers[key] == null);
    try {
      const result = await api.onboardingTurn({ field: question[0], message, question: promptFor(next), language });
      const draft = { ...answers };
      let extra = false;
      for (const [field] of questions) {
        if (field !== question[0] && draft[field] == null && result.updates?.[field] != null) {
          draft[field] = result.updates[field];
          extra = true;
        }
      }
      if (result.value != null) draft[question[0]] = result.value;
      if (result.value != null || extra) {
        await storage.setItem(draftKey, JSON.stringify(draft));
        setAnswers(draft);
      }
      const nextMissing = questions.findIndex(([key]) => draft[key] == null);
      let reply = extra ? null : result.reply;
      const replyLanguage = reply ? language : 'en-IN';
      if (result.value != null) {
        setEdit(null);
        if (nextMissing === -1) voice.stop();
        reply ||= promptFor(nextMissing);
      } else {
        reply ||= question[0] === dateKey ? 'What date should we use? You can type it as YYYY-MM-DD.' : 'What amount in rupees should we plan for? Zero is fine if you want to skip this.';
        if (!spoken) setInput(message);
      }
      setCaption({ text: reply, language: replyLanguage });
    } catch (e) {
      voice.stop();
      if (!spoken) setInput(message);
      setError(e.message);
    } finally { submitting.current = false; setBusy(false); }
  }

  function correct(index) {
    voice.stop();
    setEdit(index);
    setTyping(true);
    setInput(answers[questions[index][0]] || '');
    setError('');
    setCaption({ text: 'Let’s update that. ' + promptFor(index), language: 'en-IN' });
  }

  async function confirm() {
    if (submitting.current || reviewIssue) return;
    submitting.current = true;
    setBusy(true);
    voice.stop();
    try {
      await api.onboarding(answers);
      await storage.removeItem(draftKey);
      router.replace('/(tabs)');
    } catch (e) { setError(e.message); }
    finally { submitting.current = false; setBusy(false); }
  }

  async function chooseLanguage(code) {
    try {
      await storage.setItem('paisa_language', code);
      setLanguage(code);
      setChoosingLanguage(false);
    } catch { setError('Could not save the conversation language.'); }
  }

  function micTap() {
    setTyping(false);
    if (voice.recording || voice.handsFree) voice.microphone(language);
    else { setMuted(false); voice.startConversation(language); }
  }

  const state = voice.recording ? 'listening' : voice.playing ? 'speaking' : busy || voice.busy ? 'thinking' : 'idle';
  const reviewing = !question && !!draftKey;
  const chip = { paddingHorizontal: 15, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: theme.border, borderRadius: 23, backgroundColor: theme.surface };
  const toggleType = () => { voice.stop(); setTyping(!typing); setError(''); };

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Stage dark={mode === 'dark'}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingBottom: Math.max(18,insets.bottom) }}>
      <View style={{ flexGrow: 1, width: '100%', maxWidth: 500, paddingHorizontal: 22, paddingTop: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Wordmark/>
          <Pressable accessibilityRole="button" accessibilityLabel="Conversation language" accessibilityState={{expanded: choosingLanguage}}
            disabled={lock} onPress={() => { voice.stop(); setChoosingLanguage(!choosingLanguage); }} style={chip}>
            <Text style={{ color: theme.primary, fontWeight: '700' }}>{languages[language]}</Text>
          </Pressable>
        </View>
        {choosingLanguage && <View style={{ flexDirection:'row', flexWrap:'wrap', gap:6, marginTop:8 }}>{Object.entries(languages).map(([code,label]) =>
          <Pressable key={code} accessibilityRole="button" accessibilityState={{selected: code === language}} onPress={() => chooseLanguage(code)} style={chip}>
            <Text style={{ color: theme.primary }}>{label}</Text>
          </Pressable>)}</View>}
        <View style={{ flexGrow: reviewing ? 0 : 1, justifyContent:'center', alignItems:'center', gap: 10, paddingVertical: 18 }}>
          <Text style={{ color: theme.primary, fontSize: 13, fontWeight:'700' }}>Student planning</Text>
          {!reviewing && <View accessible accessibilityRole="progressbar" accessibilityLabel="Plan details collected"
            accessibilityValue={{min:0, max:questions.length, now: completed}} style={{ width:72, height:3, borderRadius:2, backgroundColor:theme.border }}>
            <View style={{ width: (100 * completed / questions.length) + '%', height:3, backgroundColor:theme.primary, borderRadius:2 }}/>
          </View>}
          <Buglu size={reviewing || typing ? 116 : Math.min(width * .72, height * .32, 268)} state={reviewing ? 'happy' : state}/>
          {!reviewing && <Wave active={state !== 'idle'}/>}
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{
            color: theme.text, textAlign:'center', fontSize: caption?.text?.length > 98 ? 22 : 28,
            lineHeight: caption?.text?.length > 98 ? 30 : 35, fontWeight:'800', letterSpacing:-.65, maxWidth: 440,
          }}>{caption?.text || 'Meeting Buglu…'}</Text>
          {available && <Pressable accessibilityRole="button" hitSlop={8} onPress={() => {
            if (!muted) voice.stop();
            else lastSpoken.current = null;
            setMuted(!muted);
          }} style={{ minHeight: 36, justifyContent:'center' }}>
            <Text style={{ color:theme.primary,fontWeight:'600' }}>{muted ? 'Voice off · Unmute' : 'Mute voice'}</Text>
          </Pressable>}
        </View>

        {reviewing && <View style={{ backgroundColor: theme.surface, padding: 18, borderRadius: 22, gap: 4 }}>
          {questions.map(([key, label], i) => <Pressable key={key} disabled={busy} accessibilityRole="button" accessibilityLabel={'Edit ' + label} onPress={() => correct(i)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, gap: 10 }}>
            <Text style={{ color: theme.text, fontWeight: '600' }}>{label}</Text>
            <Text style={{ color: theme.primary }}>{key === dateKey ? answers[key] : rupees(answers[key])} · Edit</Text>
          </Pressable>)}
          <Text style={{ color: theme.textSoft, marginVertical: 10 }}>{reviewIssue || rupees(remaining) + ' left after your planned essentials, spending and savings.'}</Text>
          <Button title="Confirm my plan" disabled={busy || !!reviewIssue} onPress={confirm}/>
        </View>}

        {question && !!draftKey && <View style={{ alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          {!typing && <>
            <Mic size={82} recording={voice.recording} disabled={!available || busy || voice.busy} onPress={micTap}/>
            <Text accessibilityLiveRegion="polite" style={{ color:theme.textSoft, textAlign:'center' }}>
              {busy ? 'Buglu is thinking…' : voice.busy ? 'Processing voice…' : voice.recording ? 'Listening…' : voice.playing ? 'Buglu is speaking' : available ? 'Tap to talk' : 'Voice unavailable. You can type your answer.'}
            </Text>
            {voice.handsFree && <Pressable accessibilityRole="button" onPress={voice.stop} style={chip}><Text style={{ color:theme.primary }}>End voice conversation</Text></Pressable>}
            <Pressable accessibilityRole="button" disabled={busy} onPress={toggleType} style={chip}><Text style={{ color:theme.primary, fontWeight:'700' }}>Type answer</Text></Pressable>
          </>}
          {typing && <View style={{ width:'100%', gap:8 }}>
            <TextInput accessibilityLabel={question[1]} value={input} onChangeText={setInput} autoFocus editable={!busy}
              returnKeyType="send" onSubmitEditing={() => send(input)} maxLength={600}
              placeholder={question[0] === dateKey ? 'YYYY-MM-DD' : 'Message Buglu'} placeholderTextColor={theme.muted}
              style={{ backgroundColor: theme.surface, color: theme.text, borderRadius: 22, paddingHorizontal: 18, height: 52, fontSize: 17 }}/>
            <Button title="Send" disabled={busy || !input.trim()} onPress={() => send(input)}/>
            {available && <Pressable accessibilityRole="button" disabled={busy} style={{alignSelf:'center', padding:10}} onPress={toggleType}>
              <Text style={{ color:theme.primary }}>Use microphone</Text>
            </Pressable>}
          </View>}
        </View>}
        {!!(error || voice.error) && <Text accessibilityLiveRegion="polite" style={{color:theme.textSoft,textAlign:'center',paddingVertical:8}}>{error || voice.error}</Text>}
        {!draftKey && !!error && <Button title="Retry setup" onPress={() => { setError(''); setAttempt(n => n+1); }}/>}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}
