import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cuisineOf, findRestaurant } from '../lib/catalog';
import { money } from '../lib/format';
import { selectionSummary } from '../lib/totals';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Button } from './Button';
import { Cover } from './Cover';
import { QtyStepper } from './Controls';
import { Icon } from './Icon';
import { PromoSection, SummaryLines, TipSection } from './Pricing';
import { Sheet } from './Sheet';

export function CartSheet() {
  const { catalog, cart, closeOverlay, totalsFor, adjustQty, removeCartItem, overlay, user } = useApp();
  const insets = useSafeAreaInsets();
  const restaurant = findRestaurant(catalog, cart.restaurantId);

  if (overlay?.type !== 'cart') return null;

  if (!user) {
    return (
      <Sheet testID="sign-in-required-sheet" sideOnWide title="Sign in required" onClose={closeOverlay} maxWidth={460}>
        <View style={[styles.empty, { paddingBottom: insets.bottom + 30 }]}>
          <Text style={styles.emptyEmoji}>📱</Text>
          <Text style={styles.emptyTitle}>Your Somali number is required</Text>
          <Text style={styles.emptyText}>Sign in with +252 to add items and place orders securely.</Text>
          <Button
            label="Continue with phone"
            onPress={() => {
              closeOverlay();
              router.push('/account');
            }}
          />
        </View>
      </Sheet>
    );
  }

  if (!restaurant || !cart.items.length) {
    return (
      <Sheet testID="cart-sheet" sideOnWide title="Your cart" titleTestID="cart-title" onClose={closeOverlay} maxWidth={460}>
        <View style={[styles.empty, { paddingBottom: insets.bottom + 30 }]}>
          <Text style={styles.emptyEmoji}>🛍️</Text>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptyText}>
            Add items from a restaurant near you and they'll show up here, ready for checkout.
          </Text>
          <Button
            testID="browse-from-cart"
            label="Browse restaurants"
            onPress={() => {
              closeOverlay();
              router.navigate('/');
            }}
          />
        </View>
      </Sheet>
    );
  }

  const totals = totalsFor(restaurant);
  const c = cuisineOf(catalog, restaurant);
  const count = totals.count;

  const titleNode = (
    <View style={styles.titleRow}>
      <Text testID="cart-title" style={styles.title}>
        Your cart
      </Text>
      <Text style={styles.titleCount}>
        {count} {count === 1 ? 'item' : 'items'}
      </Text>
    </View>
  );

  return (
    <Sheet
      testID="cart-sheet"
      sideOnWide
      title={titleNode}
      onClose={closeOverlay}
      maxWidth={460}
      footer={
        <>
          <Button
            testID="go-checkout"
            label={'Continue to checkout · ' + money(totals.total)}
            full
            size="lg"
            onPress={() => {
              closeOverlay();
              router.push('/checkout');
            }}
          />
          <Text style={styles.footNote}>
            {totals.pickup ? 'Pay online, pick up at the counter.' : "You'll confirm delivery details on the next step."}
          </Text>
        </>
      }
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: 14 }]}
      >
        <View style={styles.restRow}>
          <Text style={styles.restName}>{restaurant.name}</Text>
          <Text style={styles.restEta}>
            {totals.pickup
              ? 'Pickup · Ready in ' + restaurant.etaMin + '–' + restaurant.etaMax + ' min'
              : 'Delivery · ' + restaurant.etaMin + '–' + restaurant.etaMax + ' min'}
          </Text>
        </View>

        {cart.items.map((it, idx) => {
          const opts = selectionSummary(it.selections);
          return (
            <View key={it.key} style={styles.item} testID={'cart-item-' + idx}>
              <Cover cuisine={c} compact width={52} height={52} borderRadius={14} emojiSize={26} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.itemTop}>
                  <Text style={styles.itemName}>{it.name}</Text>
                  <Text style={styles.itemPrice}>{money(it.unitPrice * it.qty)}</Text>
                </View>
                {opts ? <Text style={styles.itemOpts}>{opts}</Text> : null}
                {it.note ? <Text style={styles.itemNote}>Note: {it.note}</Text> : null}
                <View style={styles.itemRow}>
                  <QtyStepper
                    small
                    qty={it.qty}
                    deleteAtMin
                    onDec={() => adjustQty(it.key, -1)}
                    onInc={() => adjustQty(it.key, 1)}
                    decTestID={'cart-dec-' + idx}
                    incTestID={'cart-inc-' + idx}
                    label={it.name}
                  />
                  <Pressable
                    testID={'cart-remove-' + idx}
                    accessibilityRole="button"
                    accessibilityLabel={'Remove ' + it.name}
                    onPress={() => removeCartItem(it.key)}
                    hitSlop={6}
                    style={styles.removeBtn}
                  >
                    <Icon name="trash" size={15} color={C.muted} />
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          );
        })}

        <Pressable
          testID="cart-add-more"
          accessibilityRole="button"
          onPress={() => {
            closeOverlay();
            router.navigate({ pathname: '/restaurant/[id]', params: { id: restaurant.id } });
          }}
          style={styles.addMore}
        >
          <Icon name="plus" size={16} color={C.red} />
          <Text style={styles.addMoreText}>Add more items</Text>
        </Pressable>

        <View style={styles.promoWrap}>
          <PromoSection totals={totals} idPrefix="drawer" />
        </View>
        <TipSection totals={totals} />
        <View style={styles.summary}>
          <SummaryLines totals={totals} restaurant={restaurant} />
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 20, fontWeight: '900', letterSpacing: -0.3, color: C.ink },
  titleCount: { fontSize: 13, color: C.muted, fontWeight: '600' },
  content: { paddingHorizontal: 20 },
  empty: { alignItems: 'center', paddingHorizontal: 26, paddingTop: 34 },
  emptyEmoji: { fontSize: 54, marginBottom: 10 },
  emptyTitle: { fontSize: 20, fontWeight: '900', color: C.ink, marginBottom: 8 },
  emptyText: { fontSize: 14.5, color: C.muted, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
  restRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    backgroundColor: C.bgSoft,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  restName: { fontWeight: '800', fontSize: 14, color: C.ink },
  restEta: { fontSize: 12.5, color: C.muted, fontWeight: '600' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line2 },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  itemName: { fontSize: 14.5, fontWeight: '800', color: C.ink, flex: 1, lineHeight: 19 },
  itemPrice: { fontSize: 14, fontWeight: '800', color: C.ink },
  itemOpts: { fontSize: 12.5, color: C.muted, marginTop: 2, lineHeight: 17 },
  itemNote: { fontSize: 12.5, color: C.muted, fontStyle: 'italic', marginTop: 2 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 8 },
  removeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 2 },
  removeText: { fontSize: 12.5, color: C.muted, fontWeight: '700' },
  addMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: C.line,
    borderStyle: 'dashed',
    borderRadius: 12,
    marginTop: 12,
  },
  addMoreText: { fontSize: 14, fontWeight: '800', color: C.red },
  promoWrap: { marginTop: 6, borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 2 },
  summary: { marginTop: 12, borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 8 },
  footNote: { fontSize: 12.5, color: C.muted, textAlign: 'center', marginTop: 8 },
});
