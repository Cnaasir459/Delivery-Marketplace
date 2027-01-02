import React from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { C } from '../theme';
export function BrandMark({ size = 38, color = C.red }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={0} y={0} width={48} height={48} rx={14} fill={color} />
      <Path d="M15 8h9c10 0 17 7 17 16s-7 16-17 16h-9c-2 0-4-2-4-4V12c0-2 2-4 4-4Z M20 15v18h4c6 0 10-4 10-9s-4-9-10-9h-4Z" fill="#fff" fillRule="evenodd" />
      <Path d="m28 17-6 9h5l-3 6 10-10h-5l3-5Z" fill="#fff" />
      <Path d="M4 16h5M3 24h6M4 32h5" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}
interface BrandProps { size?: 'sm' | 'md'; dark?: boolean; showWord?: boolean; }
export function Brand({ size = 'md', dark = false, showWord = true }: BrandProps) {
  const wordSize = size === 'sm' ? 17 : 21;
  return (
    <View style={styles.row} accessibilityLabel="Dhaqso home">
      <BrandMark size={size === 'sm' ? 36 : 42} />
      {showWord ? <Text style={[styles.word, { fontSize: wordSize }]} numberOfLines={1} allowFontScaling={false}>
        <Text style={{ color: dark ? C.white : C.ink }}>DHAQ</Text>
        <Text style={{ color: dark ? '#FF6B4D' : C.red }}>SO</Text>
      </Text> : null}
    </View>
  );
}
export function AnimatedBrandMark({ size = 41, color = C.red }: { size?: number; color?: string }) {
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const rotateAnim = React.useRef(new Animated.Value(-180)).current;
  React.useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }),
      Animated.timing(rotateAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]).start();
  }, [scaleAnim, rotateAnim]);
  const rotate = rotateAnim.interpolate({ inputRange: [-180, 0], outputRange: ['-180deg', '0deg'] });
  return <Animated.View style={{ transform: [{ scale: scaleAnim }, { rotate }] }}><BrandMark size={size} color={color} /></Animated.View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { fontWeight: '900', letterSpacing: 0.5, ...Platform.select({ web: { fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }, default: {} }) },
});
