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
import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../store/AppContext';
import { roleDestination } from '../lib/role-routing';
import { C } from '../theme';

export default function HomeScreen() {
  const { hydrated, user } = useApp();
  const lastDestination = useRef<string | null>(null);
  
  useEffect(() => {
    if (!hydrated) return;
    
    if (!user) {
      // Not signed in - go to sign in
      router.replace('/(auth)/account' as any);
      return;
    }
    
    const destination = roleDestination(user);
    if (lastDestination.current === destination) return;
    lastDestination.current = destination;
    router.replace(destination as any);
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