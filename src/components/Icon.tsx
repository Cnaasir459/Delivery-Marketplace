import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { StyleProp, ViewStyle } from 'react-native';
import { ICONS } from '../data/icon-paths';
import { C } from '../theme';

interface Props {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

function attrs(raw: Record<string, string | number>, color: string): Record<string, unknown> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = (k === 'fill' || k === 'stroke') && v === 'currentColor' ? color : v;
  }
  return out;
}

/** Renders one of the web app's SVG sprite symbols (synced into src/data/icon-paths.ts). */
export function Icon({ name, size = 22, color = C.ink, style }: Props) {
  const def = ICONS[name];
  if (!def) return null;
  return (
    <Svg width={size} height={size} viewBox={def.viewBox} style={style}>
      {def.els.map((el, i) => {
        const props = attrs(el.a, color) as Record<string, never>;
        if (el.t === 'path') return <Path key={i} {...props} />;
        if (el.t === 'circle') return <Circle key={i} {...props} />;
        return <Rect key={i} {...props} />;
      })}
    </Svg>
  );
}
