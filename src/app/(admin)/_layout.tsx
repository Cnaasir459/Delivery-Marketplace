/**
 * ADMIN DASHBOARD LAYOUT
 * 
 * This is the main navigation container for the Admin experience.
 * Admins see a platform-control interface with:
 * - Platform overview and statistics
 * - Customer management
 * - Merchant management
 * - Dasher management
 * - Order and delivery oversight
 * - Financial reports
 * - System settings
 * 
 * Note: Only admins can access this app.
 * Regular users are redirected to their role-specific apps.
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { AdminNav } from '../../components/AdminNav';
import { GlobalOverlays } from '../../components/GlobalOverlays';
import { ToastHost } from '../../components/ToastHost';

export default function AdminLayout() {
  const { user } = useApp();
  
  // Only admins can be in this app
  if (user?.role && user.role !== 'admin') {
    return null;
  }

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
        <Stack.Screen name="overview" />
        <Stack.Screen name="customers" />
        <Stack.Screen name="customers/[id]" options={{ title: 'Customer Profile' }} />
        <Stack.Screen name="merchants" />
        <Stack.Screen name="merchants/admin" options={{ title: 'Merchant Admin' }} />
        <Stack.Screen name="dashers" />
        <Stack.Screen name="dashers/[id]" options={{ title: 'Dasher Profile' }} />
        <Stack.Screen name="applications" options={{ title: 'Applications' }} />
        <Stack.Screen name="dasher-applications" options={{ title: 'Dasher Applications' }} />
        <Stack.Screen name="orders" options={{ title: 'Orders' }} />
        <Stack.Screen name="orders/[id]" options={{ title: 'Order Details' }} />
        <Stack.Screen name="reports" options={{ title: 'Reports' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="audit-logs" options={{ title: 'Audit Logs' }} />
        <Stack.Screen name="account-suspended" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
      <AdminNav />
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