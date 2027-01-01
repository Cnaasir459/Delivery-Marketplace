/**
 * AUTH LAYOUT
 * 
 * This is the layout for authentication and status screens that all users may need.
 * Screens in this group:
 * - Sign in / Sign up
 * - Application status (pending/rejected)
 * - Account suspended
 * 
 * Users are redirected to this layout when they first open the app,
 * if they have no account, or if their application is pending/rejected.
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C } from '../../theme';

export default function AuthLayout() {
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="account" 
          options={{ 
            title: 'Sign In',
            presentation: 'modal',
          }} 
        />
        <Stack.Screen name="register" options={{ title: 'Create Account' }} />
        <Stack.Screen name="register/[role]" options={{ title: 'Registration' }} />
        <Stack.Screen name="application-status" 
          options={{ 
            title: 'Application Status',
            presentation: 'fullScreenModal',
          }} 
        />
        <Stack.Screen name="account-suspended" 
          options={{ 
            title: 'Account Suspended',
            presentation: 'fullScreenModal',
          }} 
        />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
  },
});