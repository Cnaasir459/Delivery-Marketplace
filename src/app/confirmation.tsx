import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';
import { TrackingPanel } from '../components/TrackingPanel';
import { findRestaurant } from '../lib/catalog';
import { fmtDateTime, fmtTime, money } from '../lib/format';
import { selectionSummary } from '../lib/totals';
import { useApp } from '../store/AppContext';
import { C } from '../theme';

export default function ConfirmationScreen() {
  const { catalog, lastOrder: o, reorderLast, openCart, toast } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const twoCol = width >= 640;

  const goHome = () => {
    if (router.canGoBack()) router.dismissTo('/');
    else router.replace('/');
  };

  if (!o || !o.id) {
    return (
      <View style={styles.root}>
        <Header />
        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🧾</Text>
            <Text style={styles.emptyTitle}>No recent order</Text>
            <Text style={styles.emptySub}>Head back to the restaurants to place your first demo order.</Text>
            <Button testID="browse-restaurants" label="Browse restaurants" onPress={goHome} />
          </View>
        </View>
      </View>
    );
  }

  const pickup = o.mode === 'pickup';
  const first = (o.details.name || 'there').split(/\s+/)[0];
  const t = o.totals;
  const pay = o.payment;
  const prov = catalog.PROVIDERS[pay.provider] || catalog.PROVIDERS.evc;
  const itemCount = o.items.reduce((n, it) => n + it.qty, 0);

  const timeline = [
    { label: 'Payment request sent to +252 ' + (pay.phoneMasked || ''), at: pay.timeline.requestedAt },
    { label: 'PIN confirmed on phone', at: pay.timeline.authorizedAt },
    { label: 'Payment verified by ' + (pay.network || 'mobile money'), at: pay.timeline.verifiedAt },
    { label: 'Order confirmed at ' + o.restaurantName, at: pay.timeline.confirmedAt || o.createdAt },
  ];

  const reorder = () => {
    const rid = reorderLast();
    if (!rid) return;
    router.push({ pathname: '/restaurant/[id]', params: { id: rid } });
    setTimeout(() => openCart(), 80);
  };

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 22, paddingHorizontal: 14, paddingBottom: insets.bottom + 92 }}
      >
        <View style={styles.card} testID="confirm-card">
          <View style={styles.successHero}>
            <View style={styles.checkCircle}>
              <Icon name="check-circle" size={38} color="#0B8A45" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.successKicker}>ORDER CONFIRMED</Text>
              <Text style={styles.title} testID="confirm-title">
                Thanks, {first}! {pickup ? 'Your order is in.' : 'Your order is on its way.'}
              </Text>
            </View>
          </View>
          <Text style={styles.sub}>
            {o.restaurantName} has received your order{pickup ? ' for pickup.' : ' and is getting it ready.'}
          </Text>

          <View style={styles.eta}>
            <Icon name={pickup ? 'bag' : 'scooter'} size={17} color={C.ink} />
            <Text style={styles.etaText}>
              {pickup ? 'Ready for pickup in ' : 'Arriving in '} {o.etaMin}–{o.etaMax} min
            </Text>
          </View>

          <Text style={styles.orderId} testID="confirm-order-id">
            Order {o.id} · {itemCount} items · {fmtDateTime(o.createdAt)}
          </Text>

          <View style={styles.paid}>
            <LinearGradient colors={[prov.color, prov.color2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.paidLogo}>
              <Text style={styles.paidLogoText}>{prov.mark}</Text>
            </LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.paidTitle}>Payment verified</Text>
              <Text style={styles.paidMeta}>
                {pay.providerName || prov.name} · +252 {pay.phoneMasked || ''} · {money(pay.amount != null ? pay.amount : t.total)} · Ref{' '}
                {pay.txnRef || '—'}
              </Text>
            </View>
            <View style={styles.paidBadge}>
              <Icon name="shield" size={14} color="#0B6B3A" />
              <Text style={styles.paidBadgeText}>USD</Text>
            </View>
          </View>

          <TrackingPanel order={o} />

          <View style={styles.block}>
            <Text style={styles.blockTitle}>Payment timeline</Text>
            <View style={{ gap: 9 }}>
              {timeline.map((r, i) => (
                <View key={i} style={styles.tlRow} testID={'paytl-' + i}>
                  <View style={styles.tlDot}>
                    <Icon name="check" size={12} color="#0B8A45" />
                  </View>
                  <Text style={styles.tlLabel}>{r.label}</Text>
                  <Text style={styles.tlTime}>{fmtTime(r.at)}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.details, twoCol && { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26 }]}>
            <View style={[styles.detailCol, twoCol ? { flexBasis: '46%' } : null]}>
              <Text style={styles.colTitle}>{pickup ? 'Pick up from' : 'Deliver to'}</Text>
              {pickup ? (
                <Text style={styles.colText}>
                  <Text style={styles.strong}>{o.restaurantName}</Text>
                  {'\n'}
                  {o.restaurantAddress}
                </Text>
              ) : (
                <Text style={styles.colText}>
                  <Text style={styles.strong}>{o.details.name}</Text>
                  {'\n'}
                  {o.details.address}
                  {o.details.apt ? ', ' + o.details.apt : ''}
                  {'\n'}
                  {o.details.city}, {o.details.state}
                </Text>
              )}
              {o.details.instructions ? (
                <Text style={[styles.colSmall, { marginTop: 6 }]}>Note: {o.details.instructions}</Text>
              ) : null}
            </View>
            <View style={[styles.detailCol, twoCol ? { flexBasis: '46%' } : null]}>
              <Text style={styles.colTitle}>Contact</Text>
              <Text style={styles.colText}>
                {o.details.name}
                {'\n'}
                {o.details.phone}
              </Text>
            </View>
            <View style={[styles.detailCol, twoCol ? { flexBasis: '46%' } : null]}>
              <Text style={styles.colTitle}>Paid with</Text>
              <Text style={styles.colText}>
                {pay.providerName || prov.name} <Text style={styles.colSmall}>({pay.network || prov.network})</Text>
                {'\n'}
                <Text style={styles.colSmall}>
                  +252 {pay.phoneMasked || ''}
                  {'\n'}Ref {pay.txnRef || '—'} · demo payment
                </Text>
              </Text>
            </View>
            <View style={[styles.detailCol, twoCol ? { flexBasis: '46%' } : null]}>
              <Text style={styles.colTitle}>{pickup ? 'Pickup time' : 'Delivery window'}</Text>
              <Text style={styles.colText}>
                {o.etaMin}–{o.etaMax} min
                {'\n'}
                <Text style={styles.colSmall}>
                  {pickup ? "We'll text you when it's ready" : o.details.dropoff === 'leave' ? 'Leave it at my door' : 'Hand it to me'}
                </Text>
              </Text>
            </View>
          </View>

          <View style={styles.receipt}>
            <Text style={styles.blockTitle}>Receipt</Text>
            {o.items.map((it) => {
              const opts = selectionSummary(it.selections);
              return (
                <View key={it.key} style={styles.rRow}>
                  <Text style={styles.rLabel}>
                    {it.qty}× {it.name}
                    {opts ? <Text style={styles.rSmall}> {opts}</Text> : null}
                  </Text>
                  <Text style={styles.rVal}>{money(it.unitPrice * it.qty)}</Text>
                </View>
              );
            })}
            <View style={styles.rSep} />
            <View style={styles.rRow}>
              <Text style={styles.rLabel}>Subtotal</Text>
              <Text style={styles.rVal}>{money(t.subtotal)}</Text>
            </View>
            {t.deliveryFee > 0 ? (
              <View style={styles.rRow}>
                <Text style={styles.rLabel}>
                  Delivery fee{t.deliveryFree ? <Text style={styles.rSmall}> (free)</Text> : null}
                </Text>
                <Text style={styles.rVal}>{money(t.deliveryFee - t.deliveryDisc)}</Text>
              </View>
            ) : null}
            <View style={styles.rRow}>
              <Text style={styles.rLabel}>Service fee &amp; estimated tax</Text>
              <Text style={styles.rVal}>{money(t.serviceFee + t.tax)}</Text>
            </View>
            {t.tip > 0 ? (
              <View style={styles.rRow}>
                <Text style={styles.rLabel}>Dasher tip</Text>
                <Text style={styles.rVal}>{money(t.tip)}</Text>
              </View>
            ) : null}
            {t.offerDisc > 0 ? (
              <View style={styles.rRow}>
                <Text style={styles.rLabel}>{t.offerLabel}</Text>
                <Text style={[styles.rVal, { color: C.green }]}>−{money(t.offerDisc)}</Text>
              </View>
            ) : null}
            {t.promoDisc > 0 ? (
              <View style={styles.rRow}>
                <Text style={styles.rLabel}>Promo {t.promoCode}</Text>
                <Text style={[styles.rVal, { color: C.green }]}>−{money(t.promoDisc)}</Text>
              </View>
            ) : null}
            <View style={[styles.rRow, styles.rTotal]}>
              <Text style={[styles.rLabel, { fontSize: 17, fontWeight: '900', color: C.ink }]}>Total</Text>
              <Text style={[styles.rVal, { fontSize: 17, fontWeight: '900' }]} testID="confirm-total">
                {money(t.total)}
              </Text>
            </View>
          </View>

          <View style={styles.actions}>
            <Button testID="reorder-button" label="Reorder these items" variant="outline" icon="bag" onPress={reorder} />
            <Button testID="home-button" label="Back to restaurants" onPress={goHome} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  emptyCard: {
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    maxWidth: 460,
    width: '100%',
  },
  emptyEmoji: { fontSize: 50, marginBottom: 8 },
  emptyTitle: { fontSize: 22, fontWeight: '900', color: C.ink, marginBottom: 8 },
  emptySub: { fontSize: 14.5, color: C.muted, textAlign: 'center', lineHeight: 22, marginBottom: 18 },
  card: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 26,
    paddingBottom: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  successHero: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.greenBg, borderRadius: 18, padding: 16, marginBottom: 14 },
  successKicker: { color: C.greenInk, fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginBottom: 4 },
  checkCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 23, fontWeight: '900', letterSpacing: -0.5, color: C.ink, lineHeight: 29 },
  sub: { fontSize: 15, color: C.muted, textAlign: 'center', lineHeight: 22, marginTop: 8 },
  eta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: C.bgSoft,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginTop: 14,
  },
  etaText: { fontSize: 14, fontWeight: '800', color: C.ink },
  orderId: { fontSize: 12.5, color: C.muted, marginTop: 10, textAlign: 'center', lineHeight: 18 },
  paid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    backgroundColor: C.greenBg,
    borderWidth: 1,
    borderColor: C.greenBorder,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginTop: 16,
  },
  paidLogo: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  paidLogoText: { color: C.white, fontWeight: '900', fontSize: 18 },
  paidTitle: { fontSize: 13.5, fontWeight: '800', color: C.greenInk },
  paidMeta: { fontSize: 12, color: C.greenMid, fontWeight: '600', marginTop: 2, lineHeight: 17 },
  paidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.white,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 9,
    flexShrink: 0,
  },
  paidBadgeText: { fontSize: 11.5, fontWeight: '800', color: C.greenInk },
  block: { width: '100%', borderTopWidth: 1, borderTopColor: C.line2, marginTop: 18, paddingTop: 16 },
  blockTitle: { fontSize: 15, fontWeight: '900', color: C.ink, marginBottom: 10, textAlign: 'left' },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  tlDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.greenBg, alignItems: 'center', justifyContent: 'center' },
  tlLabel: { flex: 1, fontSize: 13, fontWeight: '700', color: C.ink, lineHeight: 18 },
  tlTime: { fontSize: 12, color: C.muted, fontWeight: '600', flexShrink: 0 },
  details: { width: '100%', borderTopWidth: 1, borderTopColor: C.line2, marginTop: 18, paddingTop: 16, rowGap: 16 },
  detailCol: { minWidth: 0 },
  colTitle: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', color: C.muted, marginBottom: 6 },
  colText: { fontSize: 14, color: C.ink, lineHeight: 21 },
  strong: { fontWeight: '800' },
  colSmall: { fontSize: 13, color: C.muted, fontWeight: '400', lineHeight: 19 },
  receipt: { width: '100%', borderTopWidth: 1, borderTopColor: C.line2, marginTop: 18, paddingTop: 16 },
  rRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  rLabel: { flex: 1, fontSize: 14, color: '#444', lineHeight: 20 },
  rSmall: { fontSize: 12.5, color: C.muted },
  rVal: { fontSize: 14, fontWeight: '700', color: C.ink, flexShrink: 0 },
  rSep: { height: 1, backgroundColor: C.line2, marginVertical: 6 },
  rTotal: { borderTopWidth: 1.5, borderTopColor: C.line, marginTop: 8, paddingTop: 11 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 20 },
});
