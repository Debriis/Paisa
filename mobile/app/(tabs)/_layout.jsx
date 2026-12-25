import React from 'react';
import { Tabs } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeContext';
import { Platform } from 'react-native';

export default function TabsLayout() {
  const { theme } = useTheme();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarStyle: {
        backgroundColor: theme.surface,
        borderTopColor: theme.border,
        height: Platform.OS === 'web' ? 62 : undefined,
        paddingTop: 6,
        paddingBottom: Platform.OS === 'web' ? 8 : 4,
      },
      tabBarActiveTintColor: theme.primary,
      tabBarInactiveTintColor: theme.muted,
      tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      sceneStyle: { backgroundColor: theme.bg },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="transactions" options={{ title: 'Spend' }} />
      <Tabs.Screen name="jars" options={{ title: 'Save' }} />
      <Tabs.Screen name="budgets" options={{ title: 'Plan' }} />
      <Tabs.Screen name="agent" options={{ title: 'Ask' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
