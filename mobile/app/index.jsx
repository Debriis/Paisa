import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../src/services/api';
import { useTheme } from '../src/theme/ThemeContext';

export default function Index() {
  const router = useRouter();
  const { theme } = useTheme();
  useEffect(() => {
    (async () => {
      const t = await api.getToken();
      if (!t) { router.replace('/account'); return; }
      try {
        const p = await api.profile();
        if (p.profile && !p.profile.onboarding_complete) router.replace('/onboarding');
        else router.replace('/(tabs)');
      } catch (e) { router.replace((await api.getToken()) ? '/(tabs)' : '/account'); }
    })();
  }, []);
  return <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center' }}><ActivityIndicator color={theme.primary} /></View>;
}
