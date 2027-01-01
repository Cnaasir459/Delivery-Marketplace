import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Restaurant } from '../../data/types';
import { money } from '../../lib/format';
import { selectionSummary, type Totals } from '../../lib/totals';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { PromoSection, SummaryLines, TipSection } from '../Pricing';

/** Checkout side column: order summary, promo code and tip picker. */
export function OrderAside({ restaurant, totals, style }: { restaurant: Restaurant; totals: Totals; style?: object }) {
  const { cart } = useApp();
  const pickup = totals.pickup;
  return (
    <View style={style}>
      <View style={styles.card} testID="co-order-summary">
        <Text style={styles.h3}>Order summary</Text>
        <Text style={styles.rest}>
          {restaurant.name} · {pickup ? 'Pickup' : 'Delivery'} {restaurant.etaMin}–{restaurant.etaMax} min
        </Text>
        <View style={styles.items}>
          {cart.items.map((it, idx) => {
            const opts = selectionSummary(it.selections);
            return (
              <View key={it.key} style={styles.item} testID={'co-item-' + idx}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.itemName}>
                    {it.qty}× {it.name}
                  </Text>
                  {opts ? <Text style={styles.itemSmall}>{opts}</Text> : null}
                  {it.note ? <Text style={styles.itemSmall}>Note: {it.note}</Text> : null}
                </View>
                <Text style={styles.itemPrice}>{money(it.unitPrice * it.qty)}</Text>
              </View>
            );
          })}
        </View>
        <View style={styles.lines}>
          <SummaryLines totals={totals} restaurant={restaurant} />
        </View>
      </View>

      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={styles.h3}>Promo &amp; tip</Text>
        <PromoSection totals={totals} idPrefix="checkout" />
        <TipSection totals={totals} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 20,
    backgroundColor: C.white,
    padding: 18,
  },
  h3: { fontSize: 17, fontWeight: '900', letterSpacing: -0.2, color: C.ink, marginBottom: 5 },
  rest: { fontSize: 12.5, fontWeight: '600', color: C.muted, marginBottom: 4 },
  items: { marginTop: 4 },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: C.line2,
  },
  itemName: { fontSize: 13.5, fontWeight: '700', color: C.ink, lineHeight: 19 },
  itemSmall: { fontSize: 12, color: C.muted, marginTop: 2, lineHeight: 16 },
  itemPrice: { fontSize: 13.5, fontWeight: '700', color: C.ink },
  lines: { marginTop: 8 },
});
