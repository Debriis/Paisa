import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../src/theme/ThemeContext';
import { api } from '../src/services/api';
import { colors, jellyColors, layout, radii, spacing } from '../src/theme/tokens';
import { Card, Heading, Muted, Input, Button, Spacer } from '../src/components/ui';
import JellyMascot from '../src/components/JellyMascot';
import JellyTransformation from '../src/components/JellyTransformation';

const DEMO_POINTS = [
  { color: 'ai', label: 'Ask', text: 'Financial questions and voice entry' },
  { color: 'spend', label: 'Spend', text: 'Every expense, sorted and clear' },
  { color: 'save', label: 'Save', text: 'Jars and goals that grow with you' },
  { color: 'plan', label: 'Plan', text: 'Budgets before the month begins' },
  { color: 'insights', label: 'Insights', text: 'Patterns, projections and next steps' },
];

export default function AuthScreen() {
  const { theme, mode: themeMode, toggle } = useTheme();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState(null);
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [transforming, setTransforming] = useState(false);
  const typingTimer = useRef(null);
  const targetRoute = useRef('/(tabs)');

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  function pingTyping() {
    setTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 520);
  }

  function switchMode(next) {
    setMode(next);
    setError('');
    setFocused(null);
  }

  function validate() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email address.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (mode === 'register' && name.trim().length > 80) return 'Name is too long.';
    return '';
  }

  async function submit() {
    const v = validate();
    if (v) { setError(v); return; }
    setError('');
    setLoading(true);
    setSuccess(false);
    try {
      if (mode === 'register') await api.register(email.trim(), password, name.trim());
      const r = await api.login(email.trim(), password);
      if (!r?.token) throw new Error('Login did not return a session token.');
      await api.setToken(r.token);
      let profile = null;
      try { profile = (await api.profile()).profile; } catch (e) { profile = null; }
      targetRoute.current = profile && !profile.onboarding_complete ? '/onboarding' : '/(tabs)';
      setSuccess(true);
      setTransforming(true);
    } catch (e) {
      setError(e?.message || 'Could not sign you in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function transformationDone() {
    if (!transforming) return;
    setTransforming(false);
    router.replace(targetRoute.current);
  }

  const mascotLook = focused === 'email' || focused === 'password' || focused === 'name' ? 'right' : 'center';
  const mascotMood = loading ? 'thinking' : success ? 'happy' : 'idle';

  const leftPanel = (
    <View style={{ flex: wide ? 1.08 : undefined, paddingTop: wide ? 36 : 10, paddingBottom: wide ? 36 : 8, paddingHorizontal: wide ? 8 : 0, alignItems: wide ? 'flex-start' : 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: wide ? 22 : 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.primaryText, fontWeight: '900', fontSize: 16 }}>P</Text>
        </View>
        <Text style={{ color: theme.text, fontWeight: '900', fontSize: 20, letterSpacing: 2 }}>PAISA</Text>
        
      </View>

      <View style={{ alignItems: 'center', alignSelf: wide ? 'flex-start' : 'center', marginTop: wide ? 4 : 0 }}>
        <JellyMascot
          size={wide ? Math.min(280, height * 0.34) : Math.min(185, width * 0.46)}
          color={success ? 'save' : loading ? 'ai' : focused === 'password' ? 'plan' : 'insights'}
          mood={mascotMood}
          look={mascotLook}
          coverEyes={focused === 'password' && !loading && !success}
          active={typing || loading}
          celebrate={success}
          floating={!success}
        />
      </View>

      <Heading size={wide ? 'hero' : 'display'} style={{ marginTop: wide ? 12 : 8, textAlign: wide ? 'left' : 'center', maxWidth: 560 }}>
        Make room for what matters.
      </Heading>
      <Muted style={{ marginTop: 10, fontSize: 15, lineHeight: 23, maxWidth: 500, textAlign: wide ? 'left' : 'center' }}>
        PAISA turns your monthly plan into five friendly jelly guides: Ask, Spend, Save, Plan and Insights. Real numbers. Clear choices. Your plan, at a glance.
      </Muted>

      {wide ? (
        <View style={{ marginTop: 26, gap: 10, width: '100%', maxWidth: 500 }}>
          {DEMO_POINTS.map(p => {
            const c = jellyColors[p.color];
            return (
              <View key={p.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.base }} />
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13, width: 58 }}>{p.label}</Text>
                <Text style={{ color: theme.muted, fontSize: 13, flex: 1 }}>{p.text}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel="Toggle color theme" style={{ marginTop: wide ? 28 : 14, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radii.pill, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}>
        <Text style={{ color: theme.muted, fontWeight: '600', fontSize: 12 }}>{themeMode === 'light' ? '◐ Dark mode' : '◑ Light mode'}</Text>
      </Pressable>
    </View>
  );

  const formPanel = (
    <View style={{ flex: wide ? 0.92 : undefined, width: '100%', maxWidth: wide ? 470 : 520, alignSelf: 'center', paddingBottom: 24 }}>
      <Card style={{ padding: wide ? 28 : 20, borderRadius: radii.xl }}>
        <View style={{ flexDirection: 'row', backgroundColor: theme.bg, borderRadius: radii.md, padding: 4, marginBottom: spacing.xl }}>
          {['login', 'register'].map(m => {
            const active = mode === m;
            return (
              <Pressable key={m} onPress={() => switchMode(m)} accessibilityRole="button" accessibilityState={{ selected: active }} style={{ flex: 1, paddingVertical: 10, borderRadius: radii.sm, backgroundColor: active ? theme.surface : 'transparent', alignItems: 'center', ...(Platform.OS === 'web' ? { cursor: 'pointer' } : {}) }}>
                <Text style={{ color: active ? theme.text : theme.muted, fontWeight: '700', fontSize: 13 }}>{m === 'login' ? 'Sign in' : 'Create account'}</Text>
              </Pressable>
            );
          })}
        </View>

        <Heading size="h1">{mode === 'login' ? 'Welcome back.' : 'Meet your money jellies.'}</Heading>
        <Muted style={{ marginTop: 6, marginBottom: spacing.xl }}>
          {mode === 'login' ? 'Sign in to continue your plan.' : 'Create your account. It takes less than a minute.'}
        </Muted>

        {error ? (
          <View accessibilityRole="alert" style={{ backgroundColor: theme.dangerSoft, borderRadius: radii.md, padding: 12, marginBottom: spacing.md, borderWidth: 1, borderColor: theme.danger }}>
            <Text style={{ color: theme.danger, fontWeight: '600', fontSize: 13 }}>{error}</Text>
          </View>
        ) : null}

        {mode === 'register' ? (
          <Input label="Name (optional)" value={name} onChangeText={v => { setName(v); pingTyping(); }} placeholder="Your name" onFocus={() => setFocused('name')} onBlur={() => setFocused(null)} returnKeyType="next" />
        ) : null}
        <Input
          label="Email"
          value={email}
          onChangeText={v => { setEmail(v); pingTyping(); }}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoComplete="email"
          onFocus={() => setFocused('email')}
          onBlur={() => setFocused(null)}
          returnKeyType="next"
        />
        <Input
          label="Password"
          value={password}
          onChangeText={v => { setPassword(v); pingTyping(); }}
          placeholder="At least 6 characters"
          secureTextEntry={!showPassword}
          onToggleSecure={() => setShowPassword(s => !s)}
          onFocus={() => setFocused('password')}
          onBlur={() => setFocused(null)}
          onSubmitEditing={submit}
          returnKeyType="go"
        />

        <Button
          title={loading ? (mode === 'login' ? 'Signing in…' : 'Creating account…') : (mode === 'login' ? 'Sign in' : 'Create my account')}
          onPress={submit}
          disabled={loading || transforming}
          style={{ marginTop: 6, minHeight: 50 }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: spacing.lg }}>
          <Muted>{mode === 'login' ? 'New to PAISA?' : 'Already have an account?'}</Muted>
          <Pressable onPress={() => switchMode(mode === 'login' ? 'register' : 'login')} accessibilityRole="button">
            <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{mode === 'login' ? 'Create account' : 'Sign in'}</Text>
          </Pressable>
        </View>
        <Muted style={{ marginTop: spacing.md, textAlign: 'center', fontSize: 11 }}>
          Your session is protected. Sign out when using a shared device.
        </Muted>
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center', marginTop: spacing.lg }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.success }} />
        <Muted style={{ fontSize: 11 }}>Your finances. A clearer view.</Muted>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ position: 'absolute', top: -140, left: wide ? width * 0.08 : -120, width: 360, height: 360, borderRadius: 360, backgroundColor: 'rgba(47,107,255,0.09)' }} />
      <View style={{ position: 'absolute', bottom: -180, right: -100, width: 400, height: 400, borderRadius: 400, backgroundColor: 'rgba(124,92,255,0.08)' }} />
      <View style={{ position: 'absolute', top: height * 0.3, right: wide ? width * 0.05 : -80, width: 180, height: 180, borderRadius: 180, backgroundColor: 'rgba(14,164,122,0.07)' }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ width: Math.min(width, layout.maxWidth), maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: wide ? 36 : 20, flex: 1, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: wide ? 56 : 14, paddingTop: Platform.OS === 'web' ? 20 : 8, paddingBottom: 24 }}>
            {leftPanel}
            {formPanel}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <JellyTransformation visible={transforming} onDone={transformationDone} />
    </View>
  );
}
