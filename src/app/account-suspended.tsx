import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { C } from '../theme';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';

export default function SuspendedScreen() {
  return (
    <View style={styles.root}>
      <Header />
      <View style={styles.content}>
        <View style={styles.icon}><Icon name="shield" size={34} color={C.red} /></View>
        <Text style={styles.title}>Account suspended</Text>
        <Text style={styles.sub}>Your account is restricted. Contact support for help.</Text>
        <Pressable onPress={() => router.replace('/')} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>Return home</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { color: C.ink, fontSize: 25, fontWeight: '900' },
  sub: { color: C.muted, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  button: { backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, marginTop: 18 },
  buttonText: { color: C.white, fontSize: 13.5, fontWeight: '900' },
});
