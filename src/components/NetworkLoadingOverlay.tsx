import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { BrandMark } from './Brand';
import { C } from '../theme';
import { getNetworkLoadingVisible, subscribeToNetworkLoading } from '../lib/network-loading';

/** Small, non-blocking center indicator for slow backend requests. */
export function NetworkLoadingOverlay() {
  const [visible, setVisible] = useState(getNetworkLoadingVisible);
  const rotation = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.35))).current;

  useEffect(() => subscribeToNetworkLoading(() => setVisible(getNetworkLoadingVisible())), []);

  useEffect(() => {
    if (!visible) {
      rotation.stopAnimation();
      pulse.stopAnimation();
      dots.forEach((dot) => dot.stopAnimation());
      rotation.setValue(0);
      pulse.setValue(1);
      dots.forEach((dot) => dot.setValue(0.35));
      return;
    }

    const spin = Animated.loop(Animated.timing(rotation, {
      toValue: 1,
      duration: 1150,
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    const breathe = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.12, duration: 550, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
    ]));
    const dotAnimations = dots.map((dot, index) => Animated.loop(Animated.sequence([
      Animated.delay(index * 140),
      Animated.timing(dot, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.timing(dot, { toValue: 0.35, duration: 260, useNativeDriver: true }),
      Animated.delay((2 - index) * 140),
    ])));

    spin.start();
    breathe.start();
    dotAnimations.forEach((animation) => animation.start());
    return () => {
      spin.stop();
      breathe.stop();
      dotAnimations.forEach((animation) => animation.stop());
    };
  }, [visible, rotation, pulse, dots]);

  if (!visible) return null;

  const spin = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View pointerEvents="none" style={styles.host} accessibilityRole="progressbar" accessibilityLabel="Loading">
      <View style={styles.indicator}>
        <View style={styles.markWrap}>
          <Animated.View style={[styles.ring, { transform: [{ rotate: spin }] }]} />
          <Animated.View style={{ transform: [{ scale: pulse }] }}>
            <BrandMark size={29} color={C.red} />
          </Animated.View>
        </View>
        <Text style={styles.label}>Loading</Text>
        <View style={styles.dots}>
          {dots.map((dot, index) => (
            <Animated.View key={index} style={[styles.dot, { opacity: dot, transform: [{ scale: dot }] }]} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 450,
    elevation: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: {
    width: 104,
    height: 112,
    borderRadius: 20,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  markWrap: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 3,
    borderColor: C.red50,
    borderTopColor: C.red,
  },
  label: { marginTop: 7, color: C.ink, fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  dots: { flexDirection: 'row', gap: 5, marginTop: 5, alignItems: 'center' },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: C.red },
});
