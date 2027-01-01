/**
 * DASHER APP LAYOUT
 * 
 * This is the main navigation container for the Dasher (delivery courier) experience.
 * Dashers see a delivery-focused interface with:
 * - Online/offline availability toggle
 * - Assigned deliveries management
 * - Delivery progress tracking
 * - Earnings dashboard
 * - Profile and settings
 * 
 * Note: Only approved dashers can access this app.
 * Pending/rejected dashers are redirected to application-status.
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { DasherNav } from '../../components/DasherNav';
import { GlobalOverlays } from '../../components/GlobalOverlays';
import { ToastHost } from '../../components/ToastHost';

export default function DasherLayout() {
  const { user } = useApp();
  
  // Only dashers can be in this app
  if (user?.role && user.role !== 'dasher') {
    return null;
  }

  // Check application status - pending users go to application-status
  if (user?.applicationStatus !== 'approved') {
    return null; // Let redirect handle this
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Header />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="dashboard" options={{ title: 'Dashboard' }} />
        <Stack.Screen name="deliveries" options={{ title: 'Deliveries' }} />
        <Stack.Screen name="delivery/[id]" options={{ title: 'Delivery Details' }} />
        <Stack.Screen name="earnings" options={{ title: 'Earnings' }} />
        <Stack.Screen name="profile" options={{ title: 'Profile' }} />
        <Stack.Screen name="application-status" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="account-suspended" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
      <DasherNav />
      <GlobalOverlays />
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
  },
});