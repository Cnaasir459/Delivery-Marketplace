import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { MarketplaceStoreCard } from '../../components/MarketplaceStoreCard';
import { useApp } from '../../store/AppContext';
import {
  categoryEmoji,
  categoryTint,
  loadMarketplace,
  type MarketplaceCategory,
  type MarketplaceStore,
} from '../../lib/marketplace';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';

let marketplaceHomeChannelSequence = 0;

export default function CustomerHomeScreen() {
  const { location, openLocation, language, user, favorites } = useApp();
  const params = useLocalSearchParams<{ view?: string }>();
  const savedView = params.view === 'saved';
  const insets = useSafeAreaInsets();
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [stores, setStores] = useState<MarketplaceStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [activeOrder, setActiveOrder] = useState<any>(null);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError(false);
    try {
      const result = await loadMarketplace(location.city);
      setCategories(result.categories);
      setStores(result.stores);
    } catch {
      setError(true);
      setCategories([]);
      setStores([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [location.city]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const channel = supabase.channel('marketplace-home-' + location.city + '-' + (++marketplaceHomeChannelSequence))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stores' }, () => { void load(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, () => { void load(true); })
      .subscribe();
    const timer = setInterval(() => { void load(true); }, 30000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [load, location.city]);

  const loadActiveOrder = useCallback(async () => {
    if (!user?.id) { setActiveOrder(null); return; }
    const { data, error: queryError } = await supabase.from('orders')
      .select('id,order_number,created_at,deliveries(status)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(8);
    if (queryError) return;
    const active = (data || []).find((row: any) => {
      const delivery = Array.isArray(row.deliveries) ? row.deliveries[0] : row.deliveries;
      return delivery && !['delivered', 'cancelled'].includes(delivery.status);
    });
    setActiveOrder(active || null);
  }, [user?.id]);

  useEffect(() => {
    void loadActiveOrder();
    if (!user?.id) return;
    const channel = supabase.channel('customer-home-orders-' + user.id + '-' + (++marketplaceHomeChannelSequence))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'customer_id=eq.' + user.id }, () => { void loadActiveOrder(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => { void loadActiveOrder(); })
      .subscribe();
    const timer = setInterval(() => { void loadActiveOrder(); }, 20000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [loadActiveOrder, user?.id]);

  const visibleStores = useMemo(() => {
    const list = savedView ? stores.filter((store) => favorites.includes(store.id)) : stores;
    return [...list].sort((a, b) => Number(b.is_open) - Number(a.is_open));
  }, [favorites, savedView, stores]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const store of stores) {
      if (store.category_id) counts[store.category_id] = (counts[store.category_id] || 0) + 1;
    }
    return counts;
  }, [stores]);

  const greeting = user?.name ? user.name.split(/\s+/)[0] : (language === 'so' ? 'Soo dhawoow' : 'Welcome');

  const openStore = (store: MarketplaceStore) => {
    if (store.id === '00000000-0000-4000-8000-000000000501') {
      router.push({ pathname: '/restaurant/[id]' as any, params: { id: store.id } });
    } else {
      router.push({ pathname: '/store/[id]' as any, params: { id: store.id } });
    }
  };

  return (
    <ScrollView
      style={styles.root}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(true); }} tintColor={C.red} />}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 104 }]}
    >
      <View style={styles.locationRow}>
        <Pressable onPress={openLocation} style={styles.locationButton} accessibilityRole="button">
          <View style={styles.pin}><Icon name="pin" size={17} color={C.red} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>{language === 'so' ? 'GEELINTA LAGU GAARAY' : 'DELIVERING TO'}</Text>
            <Text style={styles.locationText} numberOfLines={1}>{location.town ? location.town + ', ' : ''}{location.city}</Text>
          </View>
          <Icon name="chevron-down" size={18} color={C.ink} />
        </Pressable>
        <Pressable onPress={() => router.push('/(customer)/account' as any)} style={styles.avatarButton} accessibilityRole="button">
          <Icon name="user" size={20} color={C.ink} />
        </Pressable>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroKicker}>SOMALIDASH MARKETPLACE</Text>
          <Text style={styles.heroTitle}>{language === 'so' ? 'Wax kasta oo kuu dhow.' : 'Your city. One marketplace.'}</Text>
          <Text style={styles.heroSub}>
            {language === 'so' ? 'Ka baadh dukaamada iyo ganacsiyada magaaladaada.' : 'Discover local shops, products and services in one place.'}
          </Text>
          <Pressable onPress={() => router.push('/(customer)/search' as any)} style={styles.heroSearch}>
            <Icon name="search" size={18} color={C.ink} />
            <Text style={styles.heroSearchText}>{language === 'so' ? 'Raadi alaab ama dukaan' : 'Search products or stores'}</Text>
            <Icon name="arrow-right" size={17} color={C.red} />
          </Pressable>
        </View>
        <View style={styles.heroArt}><Text style={styles.heroEmoji}>🛍️</Text><Text style={styles.heroEmojiSmall}>📦</Text></View>
      </View>

      {activeOrder ? (
        <Pressable style={styles.activeOrderCard}
          onPress={() => router.push({ pathname: '/(customer)/order/[id]' as any, params: { id: activeOrder.id } })}
          accessibilityRole="button" accessibilityLabel="Track your active order">
          <View style={styles.activeOrderIcon}><Icon name="bag" size={22} color={C.white} /></View>
          <View style={styles.activeOrderCopy}>
            <Text style={styles.activeOrderKicker}>YOUR ACTIVE ORDER</Text>
            <Text style={styles.activeOrderTitle}>Order {activeOrder.order_number}</Text>
            <Text style={styles.activeOrderHint}>Tap to view status, delivery PIN and live dasher location.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={C.white} />
        </Pressable>
      ) : null}

      {!savedView ? (
        <>
          <View style={styles.sectionHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>{language === 'so' ? 'Ka dukaamayso qayb ahaan' : 'Shop by category'}</Text>
              <Text style={styles.sectionSub}>{language === 'so' ? 'Dooro waxa aad u baahan tahay' : 'Find the right local business for what you need'}</Text>
            </View>
            <Text style={styles.count}>{categories.length}</Text>
          </View>
          {loading ? (
            <View style={styles.categoryLoading}><ActivityIndicator color={C.red} /></View>
          ) : categories.length ? (
            <View style={styles.categoryGrid}>
              {categories.map((category) => (
                <Pressable key={category.id} onPress={() => router.push({ pathname: '/category/[id]' as any, params: { id: category.id } })}
                  style={({ pressed }) => [styles.categoryTile, pressed && { opacity: 0.8 }]}>
                  <View style={[styles.categoryIcon, { backgroundColor: categoryTint(category.id) }]}>
                    <Text style={styles.categoryEmoji}>{categoryEmoji(category.id)}</Text>
                  </View>
                  <View style={styles.categoryCopy}>
                    <Text style={styles.categoryName} numberOfLines={2}>{language === 'so' ? category.name_so || category.name : category.name}</Text>
                    <Text style={styles.categoryCount}>{categoryCounts[category.id] || 0} {language === 'so' ? 'dukaan' : 'stores'}</Text>
                  </View>
                  <Icon name="chevron-right" size={15} color={C.muted2} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      <View style={styles.sectionHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{savedView ? (language === 'so' ? 'Dukaamada kaydsan' : 'Your saved stores') : (language === 'so' ? 'Dukaamada kuu dhow' : 'Stores in your area')}</Text>
          <Text style={styles.sectionSub}>{savedView ? (language === 'so' ? 'Goobaha aad calaamadisay' : 'Businesses you have saved') : (language === 'so' ? 'Ganacsiyada la ansixiyay ee magaaladaada' : 'Approved local businesses, updated live')}</Text>
        </View>
        <Pressable onPress={() => router.push('/(customer)/search' as any)} style={styles.seeAll}>
          <Text style={styles.seeAllText}>{language === 'so' ? 'Dhammaan' : 'See all'}</Text>
          <Icon name="chevron-right" size={16} color={C.red} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={C.red} /><Text style={styles.loadingText}>{language === 'so' ? 'Waa la raadinayaa…' : 'Loading approved stores…'}</Text></View>
      ) : error ? (
        <View style={styles.emptyCard}>
          <Icon name="wifi-off" size={25} color={C.muted} />
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Suuqa lama heli karo' : 'Marketplace unavailable'}</Text>
          <Text style={styles.emptyText}>{language === 'so' ? 'Hubi internetka oo mar kale isku day.' : 'We could not load the marketplace. Check your connection and retry.'}</Text>
          <Pressable onPress={() => { void load(); }} style={styles.chooseButton}><Text style={styles.chooseText}>{language === 'so' ? 'Isku day' : 'Try again'}</Text></Pressable>
        </View>
      ) : visibleStores.length ? (
        <View style={styles.storeList}>
          {visibleStores.map((store) => (
            <MarketplaceStoreCard key={store.id} store={store}
              category={categories.find((category) => category.id === store.category_id)}
              language={language} onPress={() => openStore(store)} />
          ))}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Icon name={savedView ? 'heart' : 'store'} size={25} color={C.red} /></View>
          <Text style={styles.emptyTitle}>
            {savedView
              ? (language === 'so' ? 'Weli waxba ma kaydsan' : 'No saved stores yet')
              : (language === 'so' ? 'Ganacsiyo wali lama helin' : 'Local stores are joining soon')}
          </Text>
          <Text style={styles.emptyText}>
            {savedView
              ? (language === 'so' ? 'Taabo wadnaha dukaanka si aad u kaydsato.' : 'Save a store with the heart button to find it here.')
              : (language === 'so' ? 'Ma jiraan dukaamo la ansixiyay oo hadda ka muuqda ' + location.city + '.' : 'There are no approved stores listed in ' + location.city + ' yet. New merchants will appear here after approval.')}
          </Text>
          {!savedView ? <Pressable onPress={openLocation} style={styles.chooseButton}><Icon name="pin" size={15} color={C.white} /><Text style={styles.chooseText}>{language === 'so' ? 'Beddel goobta' : 'Change location'}</Text></Pressable> : null}
        </View>
      )}

      <View style={styles.trustRow}>
        <Icon name="check-circle" size={16} color={C.green} />
        <Text style={styles.trustText}>{language === 'so' ? 'Dukaamada iyo alaabtu waxay ka yimaadaan xogta tooska ah ee SomaliDash.' : 'Store listings and product availability come directly from SomaliDash merchant data.'}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { paddingHorizontal: 16, paddingTop: 14, gap: 19 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locationButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
  pin: { width: 34, height: 34, borderRadius: 12, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: C.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  locationText: { color: C.ink, fontSize: 14, fontWeight: '900', marginTop: 2 },
  avatarButton: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  hero: { minHeight: 208, backgroundColor: '#222832', borderRadius: 24, padding: 19, overflow: 'hidden', flexDirection: 'row', alignItems: 'center' },
  heroCopy: { flex: 1, zIndex: 2 },
  heroKicker: { color: '#FFB5A8', fontSize: 9, fontWeight: '900', letterSpacing: 1.7 },
  heroTitle: { color: C.white, fontSize: 26, lineHeight: 31, fontWeight: '900', marginTop: 9, maxWidth: 245 },
  heroSub: { color: 'rgba(255,255,255,0.72)', fontSize: 12, lineHeight: 18, marginTop: 7, maxWidth: 235 },
  heroSearch: { height: 44, backgroundColor: C.white, borderRadius: 13, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, maxWidth: 295 },
  heroSearchText: { flex: 1, color: C.ink2, fontSize: 12, fontWeight: '700' },
  heroArt: { width: 80, height: 120, alignItems: 'center', justifyContent: 'center', marginLeft: -5 },
  heroEmoji: { fontSize: 66 },
  heroEmojiSmall: { fontSize: 28, position: 'absolute', right: -4, bottom: 0 },
  activeOrderCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#1F6B4A', borderRadius: 18, padding: 14 },
  activeOrderIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  activeOrderCopy: { flex: 1 },
  activeOrderKicker: { color: '#C8F3D9', fontSize: 8, fontWeight: '900', letterSpacing: 1.2 },
  activeOrderTitle: { color: C.white, fontSize: 14, fontWeight: '900', marginTop: 3 },
  activeOrderHint: { color: 'rgba(255,255,255,0.82)', fontSize: 10, lineHeight: 15, marginTop: 3 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionTitle: { color: C.ink, fontSize: 19, fontWeight: '900' },
  sectionSub: { color: C.muted, fontSize: 11, marginTop: 4 },
  count: { color: C.red, fontSize: 12, fontWeight: '900' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  categoryTile: { width: '48.5%', minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 9, backgroundColor: C.white, borderRadius: 15, borderWidth: 1, borderColor: C.line },
  categoryIcon: { width: 39, height: 39, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  categoryEmoji: { fontSize: 21 },
  categoryCopy: { flex: 1, minWidth: 0, gap: 3 },
  categoryName: { color: C.ink, fontSize: 11, fontWeight: '900', lineHeight: 14 },
  categoryCount: { color: C.muted, fontSize: 9.5 },
  categoryLoading: { minHeight: 80, alignItems: 'center', justifyContent: 'center' },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { color: C.red, fontSize: 12, fontWeight: '900' },
  storeList: { gap: 13 },
  loading: { minHeight: 130, borderRadius: 18, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: C.muted, fontSize: 12 },
  emptyCard: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 20, alignItems: 'center', gap: 9 },
  emptyIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  emptyTitle: { color: C.ink, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  emptyText: { color: C.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 290 },
  chooseButton: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.red, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12, marginTop: 5 },
  chooseText: { color: C.white, fontSize: 12, fontWeight: '900' },
  trustRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 4 },
  trustText: { flex: 1, color: C.muted, fontSize: 10.5, lineHeight: 16 },
});
