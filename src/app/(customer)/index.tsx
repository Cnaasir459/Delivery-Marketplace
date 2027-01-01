/**
 * CUSTOMER HOME SCREEN
 * 
 * Main marketplace feed showing restaurants and deals.
 * This screen is only accessible to customer role users.
 */
import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';

export default function CustomerHomeScreen() {
  const { user } = useApp();
  
  // Guard: Redirect non-customers
  if (user?.role && user.role !== 'customer') {
    // The role check in _layout.tsx handles this redirect
    return null;
  }

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Customer Home</Text>
      <Text style={styles.description}>
        Welcome to SomaliDash! Browse restaurants, place orders, and track deliveries.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bgSofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: C.ink,
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: C.muted,
    textAlign: 'center',
  },
});