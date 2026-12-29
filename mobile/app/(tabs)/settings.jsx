import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Alert, Platform, AppState, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { API_BASE_URL } from '../../src/config/apiConfig';
import { Card, Heading, Muted, Button, Input, Spacer, Screen, Badge, SectionHeader, Chip } from '../../src/components/ui';
import * as storage from '../../src/services/storage';
import JellyMascot from '../../src/components/JellyMascot';
import { jellyColors, radii, spacing } from '../../src/theme/tokens';
let listener;
try { listener = require('paisa-notifications'); } catch {}
const LANGUAGES = {"en-IN": "English", "hi-IN": "हिन्दी", "ta-IN": "தமிழ்", "te-IN": "తెలుగు", "bn-IN": "বাংলা", "gu-IN": "ગુજરાતી", "kn-IN": "ಕನ್ನಡ", "ml-IN": "മലയാളം", "mr-IN": "मराठी", "od-IN": "ଓଡ଼ିଆ", "pa-IN": "ਪੰਜਾਬੀ"};

export default function Settings() {
  const { theme, mode, toggle } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [token, setToken] = useState(null);
  const [profile, setProfile] = useState(null);
  const [language, setLanguage] = useState('en-IN');
  const [access, setAccess] = useState(Platform.OS === 'web' || !listener ? 'Unavailable in browser' : 'Unavailable');

  useEffect(() => { storage.getItem('paisa_language').then(v => setLanguage(v || 'en-IN')).catch(() => {}); }, []);
  useEffect(() => { api.getToken().then(t => setToken(t)).catch(() => setToken(null)); }, []);
  useEffect(() => {
    if (token) api.profile().then(p => setProfile(p.profile)).catch(e => Alert.alert('Profile', e.message));
  }, [token]);

  useEffect(() => {
    if (Platform.OS === 'web' || !listener) return;
    const check = () => listener.isPermissionGranted().then(ok => setAccess(ok ? 'Granted' : 'Disabled')).catch(() => setAccess('Unavailable'));
    check();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') check(); });
    return () => sub.remove();
  }, []);

  useFocusEffect(useCallback(() => { api.getToken().then(t => setToken(t)).catch(() => setToken(null)); }, []));

  async function saveProfile() {
    try {
      await api.updateProfile({
        monthly_income: profile.monthly_income,
        ...(profile.rent == null ? { fixed_expenses: profile.fixed_expenses } : {}),
        savings_floor: profile.savings_floor ?? 0,
        savings_target: profile.savings_target,
        daily_limit: profile.daily_limit,
        next_income_date: profile.next_income_date || null,
      });
      Alert.alert('Profile saved');
    } catch (e) { Alert.alert('Profile', e.message); }
  }

  async function logout() {
    await api.clearToken();
    setToken(null);
    setProfile(null);
    router.replace('/account');
  }

  async function chooseLanguage(code) {
    await storage.setItem('paisa_language', code);
    setLanguage(code);
  }

  const initials = (profile?.full_name || profile?.name || 'P').trim().slice(0, 1).toUpperCase();

  return (
    <Screen contentStyle={{ maxWidth: 980 }}>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 16, marginBottom: spacing.xl }}>
        <JellyMascot size={wide ? 130 : 102} color="plan" mood="idle" />
        <View style={{ flex: 1, alignItems: wide ? 'flex-start' : 'center' }}>
          <Badge label="YOUR PAISA" tone="primary" />
          <Heading size="display" style={{ marginTop: 8, textAlign: wide ? 'left' : 'center' }}>Settings</Heading>
          <Muted style={{ marginTop: 6, textAlign: wide ? 'left' : 'center', fontSize: 14 }}>Profile, appearance, language and session controls.</Muted>
        </View>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 1.1 : undefined, width: '100%', gap: spacing.md }}>
          {token ? (
            <Card style={{ borderRadius: radii.xl, padding: wide ? 22 : 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.md }}>
                <View style={{ width: 48, height: 48, borderRadius: 17, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: theme.primaryText, fontWeight: '900', fontSize: 20 }}>{initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17 }}>{profile?.name || profile?.full_name || 'PAISA member'}</Text>
                  <Muted>{profile?.email || 'Signed in'}</Muted>
                </View>
                <Badge label="ACTIVE" tone="success" />
              </View>
              <Heading size="h2">Financial profile</Heading>
              <Muted style={{ marginTop: 4, marginBottom: spacing.md }}>Update your monthly plan. Jars still hold only real recorded money.</Muted>
              {profile ? (
                <>
                  <Input label="Monthly income (₹)" value={String(profile.monthly_income ?? '')} onChangeText={v => setProfile(p => ({ ...p, monthly_income: v }))} keyboardType="numeric" />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {profile.rent == null ? (
                    <Input label="Fixed monthly expenses (₹)" value={String(profile.fixed_expenses ?? '')} onChangeText={v => setProfile(p => ({ ...p, fixed_expenses: v }))} keyboardType="numeric" style={{ flex: 1 }} />
                    ) : <View style={{ flex: 1, justifyContent: 'center' }}>
                      <Muted>Essential reserves</Muted>
                      <Text style={{ color: theme.text, fontWeight: '700' }}>₹{Number(profile.fixed_expenses).toLocaleString('en-IN')}</Text>
                    </View>}
                    <Input label="Savings target (₹)" value={String(profile.savings_target ?? '')} onChangeText={v => setProfile(p => ({ ...p, savings_target: v }))} keyboardType="numeric" style={{ flex: 1 }} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Input label="Minimum savings (₹)" value={String(profile.savings_floor ?? 0)} onChangeText={v => setProfile(p => ({ ...p, savings_floor: v }))} keyboardType="numeric" style={{ flex: 1 }} />
                    <Input label="Daily limit (₹)" value={String(profile.daily_limit ?? '')} onChangeText={v => setProfile(p => ({ ...p, daily_limit: v }))} keyboardType="numeric" style={{ flex: 1 }} />
                  </View>
                  <View>
                    <Input label="Next income date" value={String(profile.next_income_date || '').slice(0, 10)} onChangeText={v => setProfile(p => ({ ...p, next_income_date: v }))} placeholder="YYYY-MM-DD" style={{ flex: 1 }} />
                  </View>
                  <Button title="Save profile" onPress={saveProfile} />
                </>
              ) : <Muted>Loading profile…</Muted>}
            </Card>
          ) : (
            <Card style={{ borderRadius: radii.xl, padding: wide ? 22 : 20 }}>
              <Heading size="h2">Account</Heading>
              <Muted style={{ marginTop: 6, marginBottom: spacing.md }}>Sign in to view your profile, jars and transactions.</Muted>
              <Button title="Sign in or create account" onPress={() => router.push('/account')} />
            </Card>
          )}

          <Card style={{ borderRadius: radii.xl }}>
            <Heading size="h2">Payment notifications</Heading>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 8 }}>
              <Badge label={access} tone={access === 'Granted' ? 'success' : access === 'Disabled' ? 'warning' : 'primary'} />
              <Muted>{Platform.OS === 'web' ? 'Requires Android' : 'Android listener'}</Muted>
            </View>
            <Muted>Android can collect supported payment alerts while PAISA is closed. Review detected entries in Transactions before counting them in your balance.</Muted>
            {Platform.OS === 'web' || !listener ? (
              <View style={{ marginTop: 10, backgroundColor: theme.primarySoft, borderRadius: radii.md, padding: 10 }}>
                <Text style={{ color: theme.textSoft, fontSize: 12, fontWeight: '600' }}>Payment notification access is not available in a desktop browser. Use the Android app for this feature.</Text>
              </View>
            ) : (
              <Button title="Open Android notification access" onPress={() => listener.openNotificationSettings().catch(e => Alert.alert('Settings unavailable', e.message))} style={{ marginTop: 10 }} />
            )}
          </Card>

          {token ? (
            <Card style={{ borderRadius: radii.xl }}>
              <Heading size="h2">Spoken replies</Heading>
              <Muted style={{ marginTop: 4, marginBottom: 8 }}>Choose the language PAISA uses for voice conversations.</Muted>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {Object.keys(LANGUAGES).map(code => <Chip key={code} label={LANGUAGES[code]} active={code === language} onPress={() => chooseLanguage(code)} />)}
              </View>
              <Button title="Reports, export and statements" variant="secondary" onPress={() => router.push('/records')} style={{ marginTop: spacing.md }} />
              <Button title="See insights" variant="secondary" onPress={() => router.push('/insights')} style={{ marginTop: 8 }} />
            </Card>
          ) : null}
        </View>

        <View style={{ flex: wide ? 0.9 : undefined, width: '100%', gap: spacing.md }}>
          <Card style={{ borderRadius: radii.xl }}>
            <Heading size="h2">Appearance</Heading>
            <Muted style={{ marginTop: 4, marginBottom: 10 }}>Current theme: {mode}.</Muted>
            <Button title={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`} variant="secondary" onPress={toggle} />
          </Card>

          <Card style={{ borderRadius: radii.xl }}>
            <Heading size="h2">Privacy</Heading>
            <Muted style={{ marginTop: 6 }}>Voice messages and statement PDFs you submit are processed by Sarvam. Payment notifications stay on your phone until you sync them.</Muted>
            <Muted style={{ marginTop: 6 }}>Browser sessions use temporary session storage. Native Android uses encrypted SecureStore. Browser storage is not equivalent to encrypted native storage.</Muted>
          </Card>

          {__DEV__ ? (
            <Card style={{ borderRadius: radii.xl }}>
              <Muted style={{ fontWeight: '800', fontSize: 11 }}>DEV DIAGNOSTICS</Muted>
              <Muted style={{ marginTop: 4 }}>API base URL: {API_BASE_URL}</Muted>
              <Button title="Test connection" variant="secondary" style={{ marginTop: 8 }} onPress={async () => { try { const r = await api.health(); Alert.alert(r.ok ? 'Backend reachable' : 'Health check failed'); } catch (e) { Alert.alert('Connection failed', e.message); } }} />
            </Card>
          ) : null}

          {token ? (
            <Card style={{ borderRadius: radii.xl, borderColor: theme.danger }}>
              <Heading size="h2">Session</Heading>
              <Muted style={{ marginTop: 4, marginBottom: 10 }}>Signing out removes the stored token from this device.</Muted>
              <Button title="Sign out" variant="danger" onPress={logout} />
            </Card>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
