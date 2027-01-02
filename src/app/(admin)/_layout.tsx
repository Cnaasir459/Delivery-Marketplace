import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { AdminNav } from '../../components/AdminNav';
import { GlobalOverlays } from '../../components/GlobalOverlays';
import { ToastHost } from '../../components/ToastHost';
import { roleDestination } from '../../lib/role-routing';

export default function AdminLayout() {
  const { user, authReady } = useApp();

  if (!authReady) return <View style={styles.loading}><ActivityIndicator size="large" color={C.red} /></View>;
  if (!user) return <Redirect href="/(auth)/account" />;
  if (user.role !== 'admin') return <Redirect href={roleDestination(user) as any} />;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="overview" />
        <Stack.Screen name="customers" />
        <Stack.Screen name="merchants" />
        <Stack.Screen name="dashers" />
        <Stack.Screen name="applications" />
        <Stack.Screen name="dasher-applications" />
        <Stack.Screen name="merchant-applications" />
        <Stack.Screen name="identity-archive" />
        <Stack.Screen name="orders" />
        <Stack.Screen name="reports" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="audit-logs" />
      </Stack>
      <AdminNav />
      <GlobalOverlays />
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
});