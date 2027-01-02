/**
 * CUSTOMER APP LAYOUT
 * 
 * This is the main navigation container for the Customer experience.
 * Customers see a marketplace-focused interface with:
 * - Home feed with restaurant recommendations
 * - Search and browsing capabilities
 * - Order placement and tracking
 * - Account management
 * 
 * Note: This app does NOT include merchant or dasher features.
 * Access to other roles is restricted by RLS policies.
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { CustomerNav } from '../../components/CustomerNav';
import { GlobalOverlays } from '../../components/GlobalOverlays';
import { ToastHost } from '../../components/ToastHost';

export default function CustomerLayout() {
  const { user } = useApp();
  
  // Only customers should be in this app
  if (user?.role && user.role !== 'customer') {
    // Redirect to appropriate role app by letting the root layout handle it
    return null;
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
        <Stack.Screen name="index" options={{ title: 'SomaliDash' }} />
        <Stack.Screen name="search" options={{ title: 'Search' }} />
        <Stack.Screen name="orders" options={{ title: 'Your orders' }} />
        <Stack.Screen name="order/[id]" options={{ title: 'Order details' }} />
        <Stack.Screen name="restaurant/[id]" options={{ title: 'Restaurant' }} />
        <Stack.Screen name="category/[id]" options={{ title: 'Marketplace category' }} />
        <Stack.Screen name="store/[id]" options={{ title: 'Store' }} />
        <Stack.Screen name="checkout" options={{ presentation: 'modal' }} />
        <Stack.Screen name="confirmation" options={{ title: 'Order Confirmed' }} />
        <Stack.Screen name="account" options={{ title: 'Account' }} />
        <Stack.Screen name="assistant" options={{ title: "Dhaqso AI" }} />
        <Stack.Screen name="saved" options={{ presentation: 'modal', title: 'Saved' }} />
        <Stack.Screen name="account-suspended" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="application-status" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
      <CustomerNav />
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