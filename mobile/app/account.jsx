import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../src/theme/ThemeContext';
import { api } from '../src/services/api';
import { layout, radii, spacing } from '../src/theme/tokens';
import { Card, Heading, Muted, Input, Button } from '../src/components/ui';
import Buglu from '../src/components/Buglu';
import { Sky, Wordmark } from '../src/components/PaisaArt';

export default function AuthScreen() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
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
      if (mode === 'register') {
        await api.register(email.trim(), password, name.trim());
        setMode('login');
      }
      const r = await api.login(email.trim(), password);
      if (!r?.token) throw new Error('Login did not return a session token.');
      await api.setToken(r.token);
      const { profile } = await api.profile();
      targetRoute.current = profile && !profile.onboarding_complete ? '/onboarding' : '/(tabs)';
      setSuccess(true);
      router.replace(targetRoute.current);
    } catch (e) {
      setError(e?.message || 'Could not sign you in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const leftPanel = (
    <View style={{ flex: wide ? 1 : undefined, alignItems: 'center', gap: 16, paddingTop: 26 }}>
      <Wordmark/>
      <Buglu size={wide ? 260 : 155} state={loading ? 'thinking' : success ? 'happy' : focused === 'password' ? 'closed' : typing ? 'listening' : 'idle'}/>
    </View>
  );

  const formPanel = (
    <View style={{ flex: wide ? 0.92 : undefined, width: '100%', maxWidth: wide ? 470 : 520, alignSelf: 'center', paddingBottom: 24 }}>
      <Card style={{ padding: wide ? 28 : 20, borderRadius: radii.xl, backgroundColor: "transparent", borderWidth: 0, elevation: 0, shadowOpacity: 0, boxShadow: "none" }}>
        <Heading size="h1">{mode === 'login' ? 'Welcome back' : 'Create your account'}</Heading>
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
          disabled={loading}
          style={{ marginTop: 6, minHeight: 50 }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginTop: spacing.lg }}>
          <Muted>{mode === 'login' ? 'New to PAISA?' : 'Already have an account?'}</Muted>
          <Pressable onPress={() => switchMode(mode === 'login' ? 'register' : 'login')} accessibilityRole="button">
            <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{mode === 'login' ? 'Create account' : 'Sign in'}</Text>
          </Pressable>
        </View>
      </Card>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Sky/>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ width: Math.min(width, layout.maxWidth), maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: wide ? 36 : 20, flex: 1, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: wide ? 56 : 14, paddingTop: Platform.OS === 'web' ? 20 : 8, paddingBottom: 24 }}>
            {leftPanel}
            {formPanel}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

    </View>
  );
}
