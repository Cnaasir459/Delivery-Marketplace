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
import { AppProvider } from '../store/AppContext';
import { ToastHost } from '../components/ToastHost';
import { GlobalOverlays } from '../components/GlobalOverlays';
import { SplashGate } from '../components/SplashGate';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProvider>
        <StatusBar style="dark" />
        <View style={{ flex: 1, backgroundColor: '#fff' }}>
          {/* 
            Expo Router automatically renders the appropriate nested layout
            based on the current route. The role-based layouts handle
            user authentication and role verification.
          */}
          <SplashGate />
        </View>
        <ToastHost />
        <GlobalOverlays />
      </AppProvider>
    </GestureHandlerRootView>
  );
}
