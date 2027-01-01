import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Catalog, Restaurant } from '../data/types';
import { cuisineOf, fmtReviews } from '../lib/catalog';
import { money } from '../lib/format';
import { useApp } from '../store/AppContext';
import { C, shadowSm } from '../theme';
import { Cover } from './Cover';
import { Icon } from './Icon';

interface Props {
  restaurant: Restaurant;
  catalog: Catalog;
  coverHeight: number;
}

export function RestaurantCard({ restaurant: r, catalog, coverHeight }: Props) {
  const { favorites, toggleFavorite } = useApp();
  const c = cuisineOf(catalog, r);
  const fav = favorites.includes(r.id);
  const demoStore = r.id === '00000000-0000-4000-8000-000000000501';

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: r.id } })}
        style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.92 : 1 }]}
      >
        <View style={[styles.coverWrap, shadowSm]}>
          <Cover cuisine={c} seed={r.id} height={coverHeight} borderRadius={16} />
          <View style={styles.badges} pointerEvents="none">
            {r.offer ? (
              <View style={styles.badgePromo}>
                <Text style={styles.badgePromoText}>{r.offer.label}</Text>
              </View>
            ) : null}
            {r.dashPass ? (
              <View style={styles.badgeDash}>
                <Icon name="bolt" size={12} color="#00838A" />
                <Text style={styles.badgeDashText}>DashPass</Text>
              </View>
            ) : null}
          </View>
        <View style={styles.etaPill} pointerEvents="none">
          <Icon name="clock" size={13} color={C.ink} />
          <Text style={styles.etaText}>
            {r.etaMin}–{r.etaMax} min
          </Text>
        </View>
        <Pressable
          testID={'fav-' + r.id}
          accessibilityRole="button"
          accessibilityLabel={fav ? 'Remove ' + r.name + ' from favorites' : 'Save ' + r.name + ' to favorites'}
          accessibilityState={{ selected: fav }}
          onPress={(e) => {
            e.stopPropagation?.();
            toggleFavorite(r.id);
          }}
          hitSlop={4}
          style={styles.favBtn}
        >
          <Icon name={fav ? 'heart-fill' : 'heart'} size={19} color={fav ? C.red : '#3B3B3B'} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={styles.name} numberOfLines={2}>
            {r.name}
          </Text>
          {demoStore ? (
            <View style={styles.demoBadge}><Text style={styles.demoBadgeText}>DEMO STORE</Text></View>
          ) : (
            <View style={styles.rating}>
              <Icon name="star" size={13} color={C.ink} />
              <Text style={styles.ratingNum}>{r.rating.toFixed(1)}</Text>
              <Text style={styles.ratingCount}>({fmtReviews(r.reviews)})</Text>
            </View>
          )}
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{r.price}</Text>
          <View style={styles.dot} />
          <Text style={styles.meta}>{c.label}</Text>
          <View style={styles.dot} />
          <Text style={styles.meta}>{r.distance.toFixed(1)} km</Text>
        </View>
        <View style={styles.feeRow}>
          {r.fee === 0 ? (
            <>
              <Icon name="check" size={14} color={C.green} />
              <Text style={styles.freeFee}>Free delivery</Text>
            </>
          ) : (
            <>
              <Text style={styles.feeText}>{money(r.fee)} delivery fee</Text>
              {r.offer && r.offer.type === 'free_delivery' ? (
                <>
                  <View style={styles.dot} />
                  <Text style={styles.feeText}>Free delivery w/ offer</Text>
                </>
              ) : null}
              {r.dashPass ? (
                <>
                  <View style={styles.dot} />
                  <Text style={styles.feeText}>Free over $12</Text>
                </>
              ) : null}
            </>
          )}
        </View>

        <View style={styles.paymentRow}>
          {demoStore ? (
            <View style={styles.demoPaymentTag}><Text style={styles.demoPaymentText}>Test order · no payment</Text></View>
          ) : (
            <>
              <View style={styles.paymentTag}><Text style={styles.paymentTagText}>EVC Plus</Text></View>
              <View style={styles.paymentTag}><Text style={styles.paymentTagText}>Zaad</Text></View>
              {r.dashPass ? <View style={styles.paymentTag}><Text style={styles.paymentTagText}>DashPass</Text></View> : null}
            </>
          )}
        </View>
      </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.line2,
  },
  coverWrap: { position: 'relative', borderRadius: 20, backgroundColor: C.bgSoft },
  badges: {
    position: 'absolute',
    left: 11,
    top: 11,
    right: 56,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    zIndex: 2,
  },
  badgePromo: {
    backgroundColor: C.red,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  badgePromoText: { color: C.white, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.1 },
  badgeDash: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.white,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 7,
  },
  badgeDashText: { color: '#00838A', fontSize: 11.5, fontWeight: '800' },
  favBtn: {
    position: 'absolute',
    right: 11,
    top: 11,
    zIndex: 3,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  etaPill: {
    position: 'absolute',
    right: 11,
    bottom: 11,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.white,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  etaText: { fontSize: 12.5, fontWeight: '800', color: C.ink },
  body: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 17, fontWeight: '800', letterSpacing: -0.2, color: '#161616', lineHeight: 22 },
  demoBadge: { backgroundColor: '#FFF0EC', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  demoBadgeText: { color: C.red, fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2, flexShrink: 0 },
  ratingNum: { fontSize: 13.5, fontWeight: '800', color: C.ink },
  ratingCount: { fontSize: 13, fontWeight: '600', color: C.muted },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 3, marginTop: 4 },
  meta: { fontSize: 13.5, color: C.muted },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#B9B9B9' },
  feeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 5, rowGap: 3, marginTop: 6 },
  freeFee: { fontSize: 13.5, fontWeight: '800', color: C.green },
  feeText: { fontSize: 13.5, color: '#444', fontWeight: '600' },
  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  paymentTag: {
    backgroundColor: '#EDF2F7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  paymentTagText: { fontSize: 11, fontWeight: '600', color: '#2D3748' },
  demoPaymentTag: { backgroundColor: '#FFF0EC', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  demoPaymentText: { color: C.redInk, fontSize: 10, fontWeight: '800' },
});
