import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Restaurant } from '../data/types';
import { money } from '../lib/format';
import { feeNote, type Totals } from '../lib/totals';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Button } from './Button';
import { Icon } from './Icon';

/* ----------------------------- Summary lines ------------------------------ */

function SumLine({ label, value, discount, total, note, free }: { label: string; value: string; discount?: boolean; total?: boolean; note?: string; free?: boolean }) {
  return (
    <View style={[styles.sumLine, total && styles.sumTotal]}>
      <Text style={[styles.sumLabel, total && styles.sumTotalText]}>
        {label}
        {note ? <Text style={styles.sumSmall}>{note}</Text> : null}
      </Text>
      {free ? (
        <View style={styles.freeRow}>
          <Icon name="check" size={14} color={C.green} />
          <Text style={styles.freeText}>{value}</Text>
        </View>
      ) : (
        <Text style={[styles.sumValue, discount && styles.discountText, total && styles.sumTotalText]}>{value}</Text>
      )}
    </View>
  );
}

export function SummaryLines({ totals, restaurant }: { totals: Totals; restaurant: Restaurant | null }) {
  const note = feeNote(totals, restaurant);
  return (
    <View testID="summary-lines">
      <SumLine label="Subtotal" value={money(totals.subtotal)} />
      {totals.pickup ? (
        <SumLine label="Pickup" note=" no delivery fees" value="Free" />
      ) : (
        <SumLine
          label="Delivery fee"
          note={note}
          value={totals.deliveryFree ? (totals.deliveryFee > 0 ? 'Free' : '$0.00') : money(totals.deliveryFee)}
          free={totals.deliveryFree && totals.deliveryFee > 0}
        />
      )}
      <SumLine label="Service fee" note=" 10%" value={money(totals.serviceFee)} />
      <SumLine label="Estimated tax" value={money(totals.tax)} />
      {!totals.pickup ? <SumLine label="Dasher tip" value={money(totals.tip)} /> : null}
      {totals.offerDisc > 0 && totals.offer ? (
        <SumLine label={totals.offer.label} value={'−' + money(totals.offerDisc)} discount />
      ) : null}
      {totals.promoDisc > 0 && totals.promo ? (
        <SumLine label={'Promo ' + totals.promo.code} value={'−' + money(totals.promoDisc)} discount />
      ) : null}
      <SumLine label="Total" value={money(totals.total)} total />
    </View>
  );
}

/* ------------------------------ Promo section ------------------------------ */

interface PromoProps {
  totals: Totals;
  idPrefix: 'drawer' | 'checkout';
  style?: StyleProp<ViewStyle>;
}

export function PromoSection({ totals, idPrefix, style }: PromoProps) {
  const { cart, applyPromo, removePromo } = useApp();
  const [text, setText] = useState('');
  const promo = cart.code ? totals.promo : null;

  if (promo) {
    const note =
      promo.type === 'free_delivery'
        ? 'Free delivery applied to this order'
        : totals.promoEligible
          ? 'You save ' + money(totals.promoDisc)
          : 'Add ' + money((promo.min || 0) - totals.subtotal) + ' more to use this code';
    return (
      <View style={style}>
        <View style={styles.promoApplied} testID={`promo-applied-${idPrefix}`}>
          <Text style={styles.promoAppliedText}>
            <Text style={{ fontWeight: '900' }}>{promo.code}</Text> · {note}
          </Text>
          <Pressable
            testID={`remove-promo-${idPrefix}`}
            accessibilityRole="button"
            accessibilityLabel="Remove promo code"
            onPress={removePromo}
            hitSlop={8}
          >
            <Text style={styles.promoRemove}>Remove</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const submit = () => {
    if (applyPromo(text)) setText('');
  };

  return (
    <View style={style}>
      <View style={styles.promoRow}>
        <TextInput
          testID={`promo-input-${idPrefix}`}
          accessibilityLabel="Promo code"
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder="Promo code"
          placeholderTextColor="#8A8A8A"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
          returnKeyType="done"
          style={styles.promoInput}
        />
        <Button label="Apply" variant="outline" size="md" onPress={submit} testID={`apply-promo-${idPrefix}`} style={styles.promoBtn} />
      </View>
      <Text style={styles.promoHint}>
        Try <Text style={styles.b}>SOMALI10</Text> (10% off, min. $15), <Text style={styles.b}>FREEDEL</Text> (free delivery) or{' '}
        <Text style={styles.b}>DASH5</Text> ($5 off $25+).
      </Text>
    </View>
  );
}

/* ------------------------------- Tip section ------------------------------- */

const TIP_OPTIONS: (number | 'custom')[] = [0, 18, 20, 25, 'custom'];

export function TipSection({ totals, style }: { totals: Totals; style?: StyleProp<ViewStyle> }) {
  const { cart, setTip, setCustomTip } = useApp();
  const [customText, setCustomText] = useState(() => ((cart.tipCustomCents || 0) / 100).toFixed(2));

  // Reset the text box when switching into custom mode (not on every keystroke).
  useEffect(() => {
    if (cart.tipPct === 'custom') setCustomText(((cart.tipCustomCents || 0) / 100).toFixed(2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.tipPct]);

  if (totals.pickup) return null;
  const pct = cart.tipPct;

  return (
    <View style={[styles.tipBlock, style]}>
      <View style={styles.tipTitleRow}>
        <Text style={styles.tipTitle}>Add a tip for your Dasher</Text>
        <Text style={styles.tipSub}>
          {pct === 'custom' ? '' : pct === 0 ? 'Maybe next time' : pct + '% of subtotal'}
        </Text>
      </View>
      <View style={styles.tipPills}>
        {TIP_OPTIONS.map((p) => {
          const active = String(pct) === String(p);
          const label = p === 'custom' ? 'Custom' : p === 0 ? 'No tip' : p + '%';
          return (
            <Pressable
              key={String(p)}
              testID={'tip-' + String(p)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setTip(p)}
              style={[styles.tipPill, active && styles.tipPillActive]}
            >
              <Text style={[styles.tipPillText, active && styles.tipPillTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {pct === 'custom' ? (
        <View style={styles.tipCustom}>
          <Text style={styles.tipDollar}>$</Text>
          <TextInput
            testID="tip-custom-input"
            accessibilityLabel="Custom tip in dollars"
            value={customText}
            onChangeText={(t) => {
              setCustomText(t);
              setCustomTip(t);
            }}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="0.00"
            placeholderTextColor="#9B9B9B"
            style={styles.tipInput}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sumLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 5,
  },
  sumLabel: { fontSize: 14, color: '#4A4A4A', flexShrink: 1 },
  sumSmall: { fontSize: 12, color: C.muted },
  sumValue: { fontSize: 14, color: C.ink, fontWeight: '600' },
  discountText: { color: C.green, fontWeight: '800' },
  sumTotal: {
    borderTopWidth: 1,
    borderTopColor: C.line,
    marginTop: 6,
    paddingTop: 11,
    paddingBottom: 2,
  },
  sumTotalText: { fontSize: 17, fontWeight: '900', color: C.ink },
  freeRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  freeText: { color: C.green, fontWeight: '800', fontSize: 14 },
  promoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  promoInput: {
    flex: 1,
    height: 46,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 13,
    fontSize: 15,
    color: C.ink,
    backgroundColor: C.white,
    outlineStyle: 'none',
  } as object,
  promoBtn: { minWidth: 82 },
  promoHint: { fontSize: 12.5, color: C.muted, lineHeight: 18, marginTop: 8 },
  b: { fontWeight: '800', color: '#444' },
  promoApplied: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: C.greenBg,
    borderWidth: 1,
    borderColor: C.greenBorder,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  promoAppliedText: { color: C.greenInk, fontSize: 13, fontWeight: '600', flex: 1, lineHeight: 18 },
  promoRemove: { color: C.redInk, fontWeight: '800', fontSize: 13 },
  tipBlock: { marginTop: 16, borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 14 },
  tipTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 9, flexWrap: 'wrap' },
  tipTitle: { fontSize: 14.5, fontWeight: '800', color: C.ink },
  tipSub: { fontSize: 12.5, color: C.muted, fontWeight: '600' },
  tipPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tipPill: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: C.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tipPillActive: { borderColor: C.ink, backgroundColor: C.ink },
  tipPillText: { fontWeight: '700', fontSize: 13.5, color: C.ink2 },
  tipPillTextActive: { color: C.white },
  tipCustom: {
    marginTop: 9,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 12,
    backgroundColor: C.white,
    maxWidth: 180,
  },
  tipDollar: { fontSize: 16, fontWeight: '800', color: C.muted, marginRight: 4 },
  tipInput: { flex: 1, fontSize: 16, fontWeight: '700', color: C.ink, paddingVertical: 0, outlineStyle: 'none' } as object,
});
