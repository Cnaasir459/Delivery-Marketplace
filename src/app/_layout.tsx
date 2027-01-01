import React from 'react';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppProvider } from '../store/AppContext';
import { ToastHost } from '../components/ToastHost';
import { GlobalOverlays } from '../components/GlobalOverlays';
import { BottomNav } from '../components/BottomNav';
import { SplashGate } from '../components/SplashGate';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProvider>
        <StatusBar style="dark" />
        <View style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'fade',
              contentStyle: { backgroundColor: '#fff' },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="restaurant/[id]" />
            <Stack.Screen name="checkout" />
            <Stack.Screen name="confirmation" />
            <Stack.Screen name="account" options={{ presentation: 'modal' }} />
            <Stack.Screen name="admin" />
            <Stack.Screen name="merchant" />
            <Stack.Screen name="dasher" />
            <Stack.Screen name="application-status" />
            <Stack.Screen name="account-suspended" />
          </Stack>
          <BottomNav />
          <GlobalOverlays />
          <ToastHost />
          <SplashGate />
        </View>
      </AppProvider>
    </GestureHandlerRootView>
  );
}
