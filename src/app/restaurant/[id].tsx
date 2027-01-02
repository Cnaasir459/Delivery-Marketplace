import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ScrollViewInstance } from 'react-native';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Cover } from '../../components/Cover';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';
import { cuisineOf, findRestaurant, fmtReviews } from '../../lib/catalog';
import { money } from '../../lib/format';
import { cartCount } from '../../lib/totals';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';

const TABS_H = 54;

export default function RestaurantScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = String(params.id || '');
  const { catalog, cart, location, favorites, toggleFavorite, addToCart, openItem, openCart, totalsFor } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const restaurant = useMemo(() => findRestaurant(catalog, id), [catalog, id]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const groupY = useRef<Record<number, number>>({});
  const [topH, setTopH] = useState(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setActive(0);
    groupY.current = {};
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [id]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!restaurant) return;
      const y = e.nativeEvent.contentOffset.y;
      let current = 0;
      for (let i = 0; i < restaurant.menu.length; i++) {
        const gy = groupY.current[i];
        if (gy != null && topH + gy <= y + TABS_H + 36) current = i;
      }
      setActive((prev) => (prev === current ? prev : current));
    },
    [restaurant, topH]
  );

  const scrollToGroup = (idx: number) => {
    const gy = groupY.current[idx];
    setActive(idx);
    if (gy == null) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, topH + gy - 2), animated: true });
  };

  const goHome = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!restaurant) {
    return (
      <View style={styles.root}>
        <Header />
        <View style={styles.notFound}>
          <Text style={{ fontSize: 50, marginBottom: 10 }}>🍽️</Text>
          <Text style={styles.nfTitle}>Restaurant not found</Text>
          <Text style={styles.nfText}>That restaurant isn’t part of this demo catalog any more.</Text>
          <Pressable onPress={goHome} accessibilityRole="button" style={styles.backLink}>
            <Icon name="chevron-left" size={18} color={C.ink} />
            <Text style={styles.backText}>Back to restaurants</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const c = cuisineOf(catalog, restaurant);
  const demoStore = restaurant.id === '00000000-0000-4000-8000-000000000501';
  const pickup = !demoStore && location.mode === 'pickup';
  const fav = favorites.includes(restaurant.id);
  const sameRest = cart.restaurantId === restaurant.id;
  const totals = totalsFor(sameRest ? restaurant : null);
  const count = sameRest ? cartCount(cart) : 0;

  const qtyFor = (itemId: string) =>
    sameRest ? cart.items.filter((it) => it.itemId === itemId).reduce((n, it) => n + it.qty, 0) : 0;

  const quickAdd = (item: (typeof restaurant.menu)[number]['items'][number]) => {
    if (item.opt && item.opt.length) openItem(restaurant.id, item.id);
    else addToCart(restaurant, item, [], '', 1, item.price);
  };

  const onTopLayout = (e: LayoutChangeEvent) => setTopH(e.nativeEvent.layout.height);

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        stickyHeaderIndices={[1]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 96 }}
      >
        {/* ------------------------------- Top block ------------------------------ */}
        <View style={styles.topWrap} onLayout={onTopLayout}>
          <View style={[styles.container, { paddingTop: 14 }]}>
            <Pressable testID="back-to-restaurants" onPress={goHome} accessibilityRole="button" style={styles.backLink} hitSlop={6}>
              <Icon name="chevron-left" size={18} color={C.ink} />
              <Text style={styles.backText}>Back to restaurants</Text>
            </Pressable>

            <Cover
              cuisine={c}
              seed={restaurant.id}
              height={wide ? 280 : 200}
              borderRadius={20}
              emojiSize={wide ? 130 : 96}
              style={{ marginTop: 8 }}
              testID="restaurant-banner"
            />

            <View style={styles.head}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.title} testID="restaurant-title">
                  {restaurant.name}
                </Text>
                <View style={styles.metaRow}>
                  {demoStore ? (
                    <Text style={styles.metaText}>· DEMO TEST MERCHANT</Text>
                  ) : (
                    <View style={styles.rating}>
                      <Icon name="star" size={15} color={C.ink} />
                      <Text style={styles.ratingNum}>{restaurant.rating.toFixed(1)}</Text>
                      <Text style={styles.metaText}>({fmtReviews(restaurant.reviews)} ratings)</Text>
                    </View>
                  )}
                  <Text style={styles.metaText}>· {restaurant.price}</Text>
                  <Text style={styles.metaText}>· {c.label}</Text>
                  <Text style={styles.metaText}>· {restaurant.distance.toFixed(1)} km away</Text>
                  <Text style={styles.metaText}>
                    · {pickup ? 'Pickup in ' + restaurant.etaMin + '–' + restaurant.etaMax : 'Delivered in ' + restaurant.etaMin + '–' + restaurant.etaMax} min
                  </Text>
                </View>
              </View>
              <View style={styles.headActions}>
                <Pressable
                  testID={'rest-fav-' + restaurant.id}
                  onPress={() => toggleFavorite(restaurant.id)}
                  accessibilityRole="button"
                  accessibilityLabel={fav ? 'Remove from favorites' : 'Save to favorites'}
                  accessibilityState={{ selected: fav }}
                  style={styles.favBtn}
                >
                  <Icon name={fav ? 'heart-fill' : 'heart'} size={19} color={fav ? C.red : C.ink} />
                </Pressable>
                <View style={styles.openNow}>
                  <View style={[styles.greenDot, !demoStore && { backgroundColor: C.muted2 }]} />
                  <Text style={styles.openText}>{demoStore ? 'Test orders open' : 'Preview only'}</Text>
                </View>
              </View>
            </View>

            <Text style={styles.addr}>
              {restaurant.address}
              {restaurant.fee === 0 ? ' · Free delivery' : ' · ' + money(restaurant.fee) + ' delivery fee'}
              {restaurant.dashPass ? ' · DashPass' : ''}
            </Text>

            <View style={styles.demoNotice}>
              <Icon name="info" size={16} color={C.redInk} />
              <Text style={styles.demoNoticeText}>
                {demoStore
                  ? 'This is a temporary test merchant. Orders are sent to the dasher app and no payment is taken.'
                  : 'Store preview only. Live mobile-money payment verification is not connected, so ordering is disabled.'}
              </Text>
            </View>

            {restaurant.offer ? (
              <View style={styles.offer}>
                <Icon name="tag" size={18} color="#7A3B00" />
                <Text style={styles.offerText}>
                  <Text style={{ fontWeight: '900' }}>{restaurant.offer.label}</Text> · Applied automatically at checkout
                  {restaurant.offer.min ? ' on orders of ' + money(restaurant.offer.min) + '+' : ''}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* ---------------------------- Sticky menu tabs --------------------------- */}
        <View style={styles.tabsBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.tabsRow, { maxWidth: 1240 }]}
            accessibilityRole="tablist"
            accessibilityLabel="Menu sections"
          >
            {restaurant.menu.map((g, idx) => {
              const on = idx === active;
              return (
                <Pressable
                  key={idx}
                  testID={'menu-tab-' + idx}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => scrollToGroup(idx)}
                  style={[styles.tab, on && styles.tabActive]}
                >
                  <Text style={[styles.tabText, on && styles.tabTextActive]}>{g.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* -------------------------------- Menu groups --------------------------- */}
        <View style={[styles.container, { paddingTop: 6 }]}>
          {restaurant.menu.map((g, idx) => (
            <View
              key={idx}
              testID={'menu-group-' + idx}
              onLayout={(e) => {
                groupY.current[idx] = e.nativeEvent.layout.y;
              }}
              style={{ paddingTop: 14 }}
            >
              <Text style={styles.groupTitle}>
                {g.name} <Text style={styles.groupCount}>{g.items.length} items</Text>
              </Text>
              {g.items.map((it) => {
                const qty = qtyFor(it.id);
                return (
                  <Pressable
                    key={it.id}
                    testID={'menu-item-' + it.id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      it.name + ', ' + money(it.price) + (it.opt && it.opt.length ? '. Customize to add to cart' : '')
                    }
                    onPress={() => openItem(restaurant.id, it.id)}
                    style={({ pressed }) => [styles.item, pressed && { backgroundColor: '#FAFAFA' }]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.itemNameRow}>
                        <Text style={styles.itemName}>{it.name}</Text>
                        {it.popular ? (
                          <View style={styles.popTag}>
                            <Text style={styles.popText}>Popular</Text>
                          </View>
                        ) : null}
                      </View>
                      {it.desc ? (
                        <Text style={styles.itemDesc} numberOfLines={2}>
                          {it.desc}
                        </Text>
                      ) : null}
                      <Text style={styles.itemPrice}>{money(it.price)}</Text>
                    </View>
                    <View style={styles.itemActions}>
                      <LinearGradient
                        colors={[c.cover[0], c.cover[1]]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.thumb}
                      >
                        <Text style={{ fontSize: 30 }}>{it.emoji || c.emoji}</Text>
                      </LinearGradient>
                      <Pressable
                        testID={'add-btn-' + it.id}
                        accessibilityRole="button"
                        accessibilityLabel={it.name}
                        onPress={(e) => {
                          e.stopPropagation();
                          quickAdd(it);
                        }}
                        hitSlop={4}
                        style={({ pressed }) => [styles.addBtn, qty > 0 && styles.addBtnAdded, pressed && { opacity: 0.8 }]}
                      >
                        <Icon name={qty > 0 ? 'check' : 'plus'} size={14} color={qty > 0 ? C.redInk : C.ink} />
                        <Text style={[styles.addBtnText, qty > 0 && { color: C.redInk }]}>
                          {qty > 0 ? 'Added · ' + qty : it.opt && it.opt.length ? 'Customize' : 'Add'}
                        </Text>
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <Text style={styles.disclaimer}>
            Prices are in USD. Consuming raw or undercooked meats, poultry, seafood, shellfish or eggs may increase your
            risk of foodborne illness. Demo menu data.
          </Text>
        </View>
      </ScrollView>

      {count > 0 ? (
        <View pointerEvents="box-none" style={[styles.barWrap, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            testID="view-cart-bar"
            accessibilityRole="button"
            accessibilityLabel={'View cart, ' + count + ' items, ' + money(totals.total)}
            onPress={openCart}
            style={({ pressed }) => [styles.bar, pressed && { backgroundColor: C.redDark }]}
          >
            <Text style={styles.barText}>View cart</Text>
            <View style={styles.barCount}>
              <Text style={styles.barCountText}>
                {count} {count === 1 ? 'item' : 'items'} · {money(totals.total)}
              </Text>
            </View>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  container: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 16 },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  nfTitle: { fontSize: 21, fontWeight: '900', color: C.ink, marginBottom: 6 },
  nfText: { fontSize: 14.5, color: C.muted, textAlign: 'center', marginBottom: 14 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 6, paddingRight: 8 },
  backText: { fontSize: 14, fontWeight: '800', color: C.ink },
  topWrap: {},
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginTop: 16, flexWrap: 'wrap' },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -0.8, color: '#161616', lineHeight: 34 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 4, marginTop: 6 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingNum: { fontWeight: '800', fontSize: 14, color: C.ink },
  metaText: { fontSize: 14, color: '#555' },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  favBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.white,
  },
  openNow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.greenBg,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 11,
  },
  greenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#1E9E5A' },
  openText: { fontSize: 13, fontWeight: '800', color: C.greenInk },
  addr: { fontSize: 14, color: C.muted, marginTop: 10, lineHeight: 20 },
  demoNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: C.red50, borderRadius: 12, padding: 11, marginTop: 12 },
  demoNoticeText: { flex: 1, color: C.redInk, fontSize: 11, lineHeight: 16, fontWeight: '700' },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFF6E5',
    borderWidth: 1.5,
    borderColor: '#FFE2B3',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 13,
    marginTop: 12,
  },
  offerText: { flex: 1, fontSize: 13.5, color: '#7A3B00', fontWeight: '700', lineHeight: 19 },
  tabsBar: {
    height: TABS_H,
    backgroundColor: C.white,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    justifyContent: 'center',
    zIndex: 10,
    elevation: 3,
  },
  tabsRow: { flexGrow: 1, alignItems: 'center', gap: 8, paddingHorizontal: 16, justifyContent: 'flex-start' },
  tab: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.white },
  tabActive: { backgroundColor: C.red, borderColor: C.red },
  tabText: { fontSize: 13.5, fontWeight: '700', color: C.ink2 },
  tabTextActive: { color: C.white },
  groupTitle: { fontSize: 21, fontWeight: '900', letterSpacing: -0.4, color: '#161616', marginBottom: 6 },
  groupCount: { fontSize: 13, fontWeight: '600', color: C.muted, letterSpacing: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: C.line2,
    borderRadius: 10,
  },
  itemNameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  itemName: { fontSize: 15.5, fontWeight: '700', color: '#161616', lineHeight: 21 },
  popTag: { backgroundColor: C.red50, borderRadius: 6, paddingVertical: 2, paddingHorizontal: 6 },
  popText: { fontSize: 10.5, fontWeight: '800', color: C.redInk, letterSpacing: 0.3, textTransform: 'uppercase' },
  itemDesc: { fontSize: 13.5, color: C.muted, marginTop: 4, marginBottom: 7, lineHeight: 19.5 },
  itemPrice: { fontSize: 14, fontWeight: '700', color: C.ink },
  itemActions: { alignItems: 'center', gap: 8, flexShrink: 0 },
  thumb: { width: 72, height: 72, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.white,
  },
  addBtnAdded: { borderColor: '#FFC9BF', backgroundColor: C.red50 },
  addBtnText: { fontSize: 12.5, fontWeight: '800', color: C.ink },
  disclaimer: { fontSize: 13, color: C.muted, lineHeight: 19, textAlign: 'center', paddingVertical: 26, paddingHorizontal: 10 },
  barWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, alignItems: 'center', zIndex: 30, elevation: 12 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
    maxWidth: 640,
    minHeight: 54,
    backgroundColor: C.red,
    borderRadius: 14,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  barText: { color: C.white, fontWeight: '900', fontSize: 16 },
  barCount: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  barCountText: { color: C.white, fontWeight: '800', fontSize: 13.5 },
});
