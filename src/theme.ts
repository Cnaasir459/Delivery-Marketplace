import { Platform } from 'react-native';

/** Design tokens ported from the web app's css/styles.css. */
export const C = {
  red: '#FF3008',
  redDark: '#D92500',
  red50: '#FFF0EC',
  red100: '#FFE1DA',
  redInk: '#B51F00',
  ink: '#191919',
  ink2: '#333333',
  body: '#4A4A4A',
  muted: '#767676',
  muted2: '#9B9B9B',
  line: '#E6E6E6',
  line2: '#F1F1F1',
  bg: '#FFFFFF',
  bgSoft: '#F5F5F5',
  bgSofter: '#F7F7F7',
  green: '#00875A',
  greenInk: '#0B6B3A',
  greenBg: '#EEF8F0',
  greenBorder: '#CDEBD8',
  greenMid: '#3C6B52',
  danger: '#C5221F',
  dangerInk: '#B51F00',
  danger50: '#FFF0EC',
  dangerBg: '#FDECEA',
  dangerBorder: '#F6C9C5',
  dangerBgSoft: '#FFF5F4',
  warning: '#F5A623',
  yellow: '#F5A623',
  indigo: '#5C2AE8',
  overlay: 'rgba(17,17,17,0.55)',
  black: '#000000',
  white: '#FFFFFF',
} as const;

export const R = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;

export const shadow = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  android: { elevation: 6 },
  default: { boxShadow: '0 8px 24px rgba(0,0,0,0.12)' } as object,
}) as object;

export const shadowSm = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  android: { elevation: 2 },
  default: { boxShadow: '0 1px 4px rgba(0,0,0,0.08)' } as object,
}) as object;

/** Breakpoint used by the web app for phone → tablet layout. */
export const WIDE_BREAKPOINT = 700;
export const DESKTOP_BREAKPOINT = 960;
export const HIT = 44;

export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
