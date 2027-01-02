/**
 * ROOT LAYOUT - SomaliDash Marketplace
 * 
 * This is the entry point that routes users to their appropriate app experience
 * based on their role. The app is now structured as four independent experiences:
 * 
 * - Customer App: Browse restaurants, place orders, track deliveries
 * - Dasher App: Manage deliveries, update status, view earnings
 * - Merchant App: Manage orders, products, and business settings
 * - Admin Dashboard: Platform oversight and user management
 * 
 * Users are automatically routed to their role-appropriate experience after login.
 */
import React from 'react';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { Slot } from 'expo-router';
import { AppProvider } from '../store/AppContext';
import { ToastHost } from '../components/ToastHost';
import { GlobalOverlays } from '../components/GlobalOverlays';
import { SplashGate } from '../components/SplashGate';
import { PushRegistration } from '../components/PushRegistration';
import { NetworkLoadingOverlay } from '../components/NetworkLoadingOverlay';
import '../lib/dasherLocationTask';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProvider>
        <PushRegistration />
        <StatusBar style="dark" />
        <View style={{ flex: 1, backgroundColor: '#fff' }}>
          <Slot />
        </View>
        <SplashGate />
        <ToastHost />
        <GlobalOverlays />
        <NetworkLoadingOverlay />
      </AppProvider>
    </GestureHandlerRootView>
  );
}
