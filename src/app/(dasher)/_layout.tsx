import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { DasherNav } from '../../components/DasherNav';
import { GlobalOverlays } from '../../components/GlobalOverlays';
import { ToastHost } from '../../components/ToastHost';
import { roleDestination } from '../../lib/role-routing';

export default function DasherLayout() {
  const { user, authReady } = useApp();

  if (!authReady) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={C.red} /></View>;
  }
  if (!user) return <Redirect href="/(auth)/account" />;
  if (user.role !== 'dasher') return <Redirect href={roleDestination(user) as any} />;
  if (user.accountStatus !== 'active') return <Redirect href="/(auth)/account-suspended" />;
  if (user.applicationStatus !== 'approved') return <Redirect href="/(auth)/application-status" />;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="dashboard" options={{ title: 'Dashboard' }} />
        <Stack.Screen name="deliveries" options={{ title: 'Deliveries' }} />
        <Stack.Screen name="history" options={{ title: 'Delivery History' }} />
        <Stack.Screen name="earnings" options={{ title: 'Earnings' }} />
        <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      </Stack>
      <DasherNav />
      <GlobalOverlays />
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
});