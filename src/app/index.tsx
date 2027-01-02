import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../store/AppContext';
import { roleDestination } from '../lib/role-routing';
import { C } from '../theme';

export default function HomeScreen() {
  const { hydrated, authReady, user } = useApp();
  const lastDestination = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || !authReady) return;
    if (!user) {
      router.replace('/(auth)/account' as any);
      return;
    }
    const destination = roleDestination(user);
    if (lastDestination.current === destination) return;
    lastDestination.current = destination;
    router.replace(destination as any);
  }, [hydrated, authReady, user]);

  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={C.red} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bgSofter },
});