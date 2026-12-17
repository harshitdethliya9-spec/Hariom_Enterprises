import React from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/theme/colors';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.amber,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: Platform.OS === 'ios' ? 84 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Overview',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size} color={typeof color === 'string' ? color : COLORS.textMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: 'Attendance',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={typeof color === 'string' ? color : COLORS.textMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="work"
        options={{
          title: 'Work & Pipes',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="hammer-outline" size={size} color={typeof color === 'string' ? color : COLORS.textMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="jcb"
        options={{
          title: 'JCB Logs',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="speedometer-outline" size={size} color={typeof color === 'string' ? color : COLORS.textMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="ledger"
        options={{
          title: 'Cashbook',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="wallet-outline" size={size} color={typeof color === 'string' ? color : COLORS.textMuted} />
          ),
        }}
      />
    </Tabs>
  );
}
