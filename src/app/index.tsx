/**
 * ROLE-BASED ENTRY POINT
 * 
 * This is the main entry point that checks user role and routes them
 * to their appropriate application experience:
 * - Customer -> /(customer)
 * - Merchant -> /(merchant)  
 * - Dasher -> /(dasher)
 * - Admin -> /(admin)
 * - No user -> /(auth)/account (sign in)
 */
import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../store/AppContext';
import { C } from '../theme';

export default function HomeScreen() {
  const { hydrated, user } = useApp();
  
  useEffect(() => {
    if (!hydrated) return;
    
    if (!user) {
      // Not signed in - go to sign in
      router.replace('/(auth)/account' as any);
      return;
    }
    
    // Route based on role
    switch (user.role) {
      case 'customer':
        router.replace('/(customer)' as any);
        break;
      case 'merchant':
        router.replace((user.applicationStatus === 'approved' ? '/(merchant)' : '/(auth)/application-status') as any);
        break;
      case 'dasher':
        router.replace((user.applicationStatus === 'approved' ? '/(dasher)' : '/(auth)/application-status') as any);
        break;
      case 'admin':
        router.replace('/(admin)' as any);
        break;
      default:
        router.replace('/(customer)' as any);
    }
  }, [hydrated, user]);
  
  // Show loading while routing
  if (!hydrated) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.red} />
      </View>
    );
  }
  
  // This should rarely render - just in case routing is slow
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={C.red} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.bgSofter,
  },
});