import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Cuisine } from '../data/types';
import { seeded } from '../lib/catalog';

interface Props {
  cuisine: Cuisine;
  /** Stable key used to vary the decorative layout between restaurants. */
  seed?: string | number;
  height?: number;
  width?: number | `${number}%`;
  borderRadius?: number;
  emojiSize?: number;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
}

/**
 * Cover art replacement for the web app's SVG data-URI illustrations:
 * a gradient card with a large dish emoji and floating decorative food emojis.
 */
export function Cover({
  cuisine,
  seed = 0,
  height = 170,
  width,
  borderRadius = 16,
  emojiSize,
  compact,
  style,
  testID,
  children,
}: Props) {
  const s = seeded(String(seed || cuisine.label), 7);
  const main = emojiSize ?? (compact ? 34 : Math.min(96, Math.max(48, height * 0.52)));
  const deco = cuisine.deco && cuisine.deco.length ? cuisine.deco : [cuisine.emoji];
  const positions = [
    { left: '7%', top: '10%', rot: '-14deg' },
    { right: '8%', top: '6%', rot: '12deg' },
    { left: '13%', bottom: '4%', rot: '10deg' },
    { right: '10%', bottom: '6%', rot: '-12deg' },
  ] as const;
  return (
    <View style={[{ height, width, borderRadius, overflow: 'hidden' }, style]} testID={testID}>
      <LinearGradient
        colors={[cuisine.cover[0], cuisine.cover[1]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {!compact ? (
        <View
          style={{
            position: 'absolute',
            alignSelf: 'center',
            top: '50%',
            marginTop: -height * 0.34,
            width: height * 0.68,
            height: height * 0.68,
            borderRadius: height,
            backgroundColor: 'rgba(255,255,255,0.28)',
          }}
        />
      ) : null}
      {!compact
        ? deco.slice(0, 4).map((e, i) => {
            const p = positions[i];
            return (
              <Text
                key={i}
                allowFontScaling={false}
                style={[
                  styles.deco,
                  p as object,
                  {
                    fontSize: main * 0.58,
                    opacity: 0.42,
                    transform: [{ rotate: (p.rot as string) || (s > 0.5 ? '8deg' : '-8deg') }],
                  },
                ]}
              >
                {e}
              </Text>
            );
          })
        : null}
      <View style={styles.center}>
        <Text
          allowFontScaling={false}
          style={{
            fontSize: main,
            lineHeight: main * 1.2,
            transform: [{ rotate: s > 0.66 ? '5deg' : s < 0.33 ? '-5deg' : '0deg' }],
          }}
        >
          {cuisine.emoji}
        </Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  deco: { position: 'absolute' },
});
