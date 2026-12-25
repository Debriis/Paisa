import React from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { ThemeProvider } from '../src/theme/ThemeContext';
import { StatusBar } from 'expo-status-bar';
import ErrorBoundary from '../src/components/ErrorBoundary';

export default function RootLayout() {
  return (
    <ThemeProvider>
      <StatusBar style="auto" />
      <ErrorBoundary>
        <SafeAreaView edges={['top']} style={{flex:1}}><Stack screenOptions={{ headerShown: false }} /></SafeAreaView>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
