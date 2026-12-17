import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SiteProvider } from '@/context/SiteContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SiteProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
      </SiteProvider>
    </SafeAreaProvider>
  );
}
