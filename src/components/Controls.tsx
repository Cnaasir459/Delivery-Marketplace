import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C } from '../theme';
import { Icon } from './Icon';

/* ------------------------------- Qty stepper ------------------------------- */

interface QtyProps {
  qty: number;
  onDec: () => void;
  onInc: () => void;
  small?: boolean;
  min?: number;
  max?: number;
  deleteAtMin?: boolean;
  decTestID?: string;
  incTestID?: string;
  label?: string;
}

export function QtyStepper({
  qty,
  onDec,
  onInc,
  small,
  min = 1,
  max = 30,
  deleteAtMin,
  decTestID,
  incTestID,
  label,
}: QtyProps) {
  const decDisabled = deleteAtMin ? false : qty <= min;
  const incDisabled = qty >= max;
  const btn = small ? 28 : 32;
  const ico = small ? 14 : 16;
  return (
    <View style={[styles.stepper, small && { padding: 2 }]} accessibilityLabel={label ? label + ', quantity ' + qty : 'Quantity ' + qty}>
      <Pressable
        testID={decTestID}
        accessibilityRole="button"
        accessibilityLabel={deleteAtMin && qty <= min ? 'Remove item' : 'Decrease quantity'}
        disabled={decDisabled}
        onPress={onDec}
        hitSlop={4}
        style={[styles.stepBtn, { width: btn, height: btn, opacity: decDisabled ? 0.35 : 1 }]}
      >
        <Icon name={deleteAtMin && qty <= min ? 'trash' : 'minus'} size={ico} color={C.ink} />
      </Pressable>
      <Text style={[styles.qtyVal, small && { minWidth: 22, fontSize: 14 }]}>{qty}</Text>
      <Pressable
        testID={incTestID}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        disabled={incDisabled}
        onPress={onInc}
        hitSlop={4}
        style={[styles.stepBtn, { width: btn, height: btn, opacity: incDisabled ? 0.35 : 1 }]}
      >
        <Icon name="plus" size={ico} color={C.ink} />
      </Pressable>
    </View>
  );
}

/* -------------------------------- Segmented -------------------------------- */

interface SegOption {
  key: string;
  label: string;
  icon?: string;
}

interface SegProps {
  options: SegOption[];
  value: string;
  onChange: (key: string) => void;
  testIDPrefix?: string;
  style?: object;
  full?: boolean;
}

export function Segmented({ options, value, onChange, testIDPrefix, style, full }: SegProps) {
  return (
    <View style={[styles.segWrap, full && { alignSelf: 'stretch' }, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            testID={testIDPrefix ? `${testIDPrefix}-${o.key}` : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.key)}
            style={[styles.segBtn, full && { flex: 1 }, active && styles.segActive]}
          >
            {o.icon ? <Icon name={o.icon} size={16} color={active ? C.ink : '#555'} /> : null}
            <Text style={[styles.segText, active && { color: C.ink }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 999,
    padding: 3,
    alignSelf: 'flex-start',
  },
  stepBtn: { borderRadius: 999, backgroundColor: C.bgSoft, alignItems: 'center', justifyContent: 'center' },
  qtyVal: { minWidth: 26, textAlign: 'center', fontWeight: '800', fontSize: 15, color: C.ink },
  segWrap: {
    flexDirection: 'row',
    backgroundColor: C.bgSoft,
    borderRadius: 999,
    padding: 4,
    gap: 2,
    alignSelf: 'flex-start',
  },
  segBtn: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segActive: {
    backgroundColor: C.white,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segText: { fontWeight: '700', fontSize: 14, color: '#555' },
});
