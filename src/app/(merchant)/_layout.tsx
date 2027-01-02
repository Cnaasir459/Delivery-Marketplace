/**
 * MERCHANT APP LAYOUT
 * 
 * This is the main navigation container for the Merchant experience.
 * Merchants see a business-management interface with:
 * - Dashboard with order and revenue overview
 * - Order management
 * - Product/menu management
 * - Business settings
 * - Analytics and reports
 * 
 * Note: Only approved merchants can access this app.
 * Pending/rejected merchants are redirected to application-status.
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { MerchantNav } from '../../components/MerchantNav';
import { GlobalOverlays } from '../../components/GlobalOverlays';
import { ToastHost } from '../../components/ToastHost';

export default function MerchantLayout() {
  const { user } = useApp();
  
  // Only merchants can be in this app
  if (user?.role && user.role !== 'merchant') {
    return null;
  }

  // Check application status - pending users go to application-status
  if (user?.applicationStatus !== 'approved') {
    return null; // Let redirect handle this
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
        <Stack.Screen name="dashboard" options={{ title: 'Dashboard' }} />
        <Stack.Screen name="orders" options={{ title: 'Orders' }} />
        <Stack.Screen name="order/[id]" options={{ title: 'Order Details' }} />
        <Stack.Screen name="products" options={{ title: 'Products' }} />
        <Stack.Screen name="product/[id]" options={{ title: 'Product Details' }} />
        <Stack.Screen name="analytics" options={{ title: 'Analytics' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="assistant" options={{ title: "Dhaqso AI" }} />
        <Stack.Screen name="application-status" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="account-suspended" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
      <MerchantNav />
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