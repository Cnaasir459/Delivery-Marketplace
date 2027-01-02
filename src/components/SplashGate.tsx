import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { C } from '../theme';
import { BrandMark } from './Brand';
import { useApp } from '../store/AppContext';

export function SplashGate() {
  const { hydrated, authReady } = useApp();
  const [finished, setFinished] = React.useState(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.82)).current;

  useEffect(() => {
    if (!hydrated || !authReady) return;
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 55, useNativeDriver: true }).start();
    const timer = setTimeout(async () => {
      Animated.timing(opacity, { toValue: 0, duration: 320, useNativeDriver: true }).start(async ({ finished: completed }) => {
        if (!completed) return;
        await SplashScreen.hideAsync();
        setFinished(true);
      });
    }, 1050);
    return () => clearTimeout(timer);
  }, [hydrated, authReady, opacity, scale]);

  if (finished) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.splash, { opacity }]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <BrandMark size={92} color={C.white} />
      </Animated.View>
      <Text style={styles.title}>SOMALI<Text style={styles.accent}>DASH</Text></Text>
      <Text style={styles.tagline}>Your city, delivered.</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  splash: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    backgroundColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: C.white, fontSize: 28, fontWeight: '900', letterSpacing: 0.5, marginTop: 18 },
  accent: { color: '#FF6A55' },
  tagline: { color: '#B9B9B9', fontSize: 14, fontWeight: '600', marginTop: 8 },
});
