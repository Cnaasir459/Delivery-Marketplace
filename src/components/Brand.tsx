import React from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { C } from '../theme';

export function BrandMark({ size = 38, color = C.red }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={(size * 34) / 48} viewBox="0 0 48 34">
      <Path
        d="M3 3h23c10.5 0 19 8.5 19 19v1.2c0 4.3-3.5 7.8-7.8 7.8H15.4C8.6 31 3 25.4 3 18.6V3z"
        fill={color}
      />
      <Path
        d="M11.5 11h16.2c4.7 0 8.5 3.8 8.5 8.5v.6c0 1.8-1.5 3.3-3.3 3.3H23"
        fill="none"
        stroke="#fff"
        strokeWidth={3.4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

interface BrandProps {
  size?: 'sm' | 'md';
  dark?: boolean;
  showWord?: boolean;
}

export function Brand({ size = 'md', dark = false, showWord = true }: BrandProps) {
  const wordSize = size === 'sm' ? 17 : 21;
  return (
    <View style={styles.row} accessibilityLabel="SomaliDash home">
      <BrandMark size={size === 'sm' ? 34 : 41} color={dark ? C.red : C.red} />
      {showWord ? (
        <Text style={[styles.word, { fontSize: wordSize }]} numberOfLines={1} allowFontScaling={false}>
          <Text style={{ color: dark ? C.white : C.ink }}>SOMALI</Text>
          <Text style={{ color: dark ? '#FF5A45' : C.red }}>DASH</Text>
        </Text>
      ) : null}
    </View>
  );
}

export function AnimatedBrandMark({ size = 41, color = C.red }: { size?: number; color?: string }) {
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const rotateAnim = React.useRef(new Animated.Value(-180)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(rotateAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scaleAnim, rotateAnim]);

  const rotate = rotateAnim.interpolate({
    inputRange: [-180, 0],
    outputRange: ['-180deg', '0deg'],
  });

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }, { rotate }] }}>
      <BrandMark size={size} color={color} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: {
    fontWeight: '900',
    letterSpacing: -0.3,
    ...Platform.select({ web: { fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }, default: {} }),
  },
});
