import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { C } from '../theme';
import { Icon } from './Icon';

type Variant = 'primary' | 'outline' | 'dark' | 'ghost' | 'soft';
type Size = 'sm' | 'md' | 'lg';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: string;
  rightIcon?: string;
  iconSize?: number;
  disabled?: boolean;
  full?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  numberOfLines?: number;
  haptic?: boolean;
}

const BG: Record<Variant, string> = {
  primary: C.red,
  outline: C.white,
  dark: C.ink,
  ghost: 'transparent',
  soft: C.bgSoft,
};
const FG: Record<Variant, string> = {
  primary: C.white,
  outline: C.ink,
  dark: C.white,
  ghost: C.ink,
  soft: C.ink,
};
const PAD: Record<Size, { h: number; v: number; font: number; minH: number }> = {
  sm: { h: 14, v: 8, font: 13.5, minH: 36 },
  md: { h: 20, v: 12, font: 15, minH: 44 },
  lg: { h: 24, v: 15, font: 16, minH: 52 },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  rightIcon,
  iconSize,
  disabled,
  full,
  testID,
  accessibilityLabel,
  style,
  textStyle,
  numberOfLines,
  haptic = true,
}: Props) {
  const pad = PAD[size];
  const fg = FG[variant];
  const ico = iconSize ?? (size === 'lg' ? 19 : 17);
  const handlePress = () => {
    if (haptic) void Haptics.selectionAsync().catch(() => {});
    onPress && onPress();
  };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: BG[variant],
          paddingHorizontal: pad.h,
          paddingVertical: pad.v,
          minHeight: pad.minH,
          borderColor: variant === 'outline' ? '#D7D7D7' : 'transparent',
          borderWidth: variant === 'outline' ? 1.5 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.86 : 1,
          width: full ? '100%' : undefined,
        },
        style,
      ]}
    >
      <View style={styles.inner}>
        {icon ? <Icon name={icon} size={ico} color={fg} /> : null}
        <Text
          numberOfLines={numberOfLines}
          style={[{ color: fg, fontSize: pad.font, fontWeight: '800', textAlign: 'center' }, textStyle]}
        >
          {label}
        </Text>
        {rightIcon ? <Icon name={rightIcon} size={ico} color={fg} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexShrink: 1,
  },
});
