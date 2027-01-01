import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { RestaurantCard } from '../../components/RestaurantCard';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';

export default function CustomerHomeScreen() {
  const { catalog, location, openLocation, language, user, favorites } = useApp();
  const params = useLocalSearchParams<{ view?: string }>();
  const savedView = params.view === 'saved';
  const insets = useSafeAreaInsets();
  const [storeIds, setStoreIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeOrder, setActiveOrder] = useState<any>(null);
  const realtimeGeneration = useRef(0);

  const loadStores = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('stores')
      .select('id')
      .eq('city', location.city)
      .eq('status', 'approved')
      .eq('is_open', true);
    if (!error) setStoreIds((data || []).map((row) => row.id));
    else setStoreIds([]);
    setLoading(false);
  }, [location.city]);

  useEffect(() => { void loadStores(); }, [loadStores]);

  const loadActiveOrder = useCallback(async () => {
    if (!user?.id) { setActiveOrder(null); return; }
    const { data, error } = await supabase.from('orders')
      .select('id,order_number,created_at,deliveries(status)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(8);
    if (error) return;
    const active = (data || []).find((row: any) => {
      const delivery = Array.isArray(row.deliveries) ? row.deliveries[0] : row.deliveries;
      return delivery && !['delivered', 'cancelled'].includes(delivery.status);
    });
    setActiveOrder(active || null);
  }, [user?.id]);

  useEffect(() => {
    void loadActiveOrder();
    if (!user?.id) return;
    // Give every effect instance its own topic. Route transitions/Strict Mode can
    // overlap async channel removal with a new mount of this screen.
    const channel = supabase.channel('customer-home-orders-' + user.id + '-' + (++realtimeGeneration.current))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'customer_id=eq.' + user.id }, () => { void loadActiveOrder(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => { void loadActiveOrder(); })
      .subscribe();
    const refresh = setInterval(() => { void loadActiveOrder(); }, 20000);
    return () => { clearInterval(refresh); void supabase.removeChannel(channel); };
  }, [loadActiveOrder, user?.id]);

  const restaurants = catalog.RESTAURANTS.filter((r) => storeIds.includes(r.id) && (!savedView || favorites.includes(r.id)));
  const greeting = user?.name ? user.name.split(/\s+/)[0] : (language === 'so' ? 'Soo dhawoow' : 'Welcome');

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}>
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
          <Text style={styles.heroKicker}>SOMALIDASH</Text>
          <Text style={styles.heroTitle}>{language === 'so' ? 'Cuntada aad jeceshahay.' : 'Good food. Delivered.'}</Text>
          <Text style={styles.heroSub}>{language === 'so' ? 'Ka dalbo dukaamada iyo maqaayadaha kuu dhow.' : 'Discover local favourites and get them delivered.'}</Text>
          <Pressable onPress={() => router.push('/(customer)/search' as any)} style={styles.heroSearch}>
            <Icon name="search" size={18} color={C.ink} />
            <Text style={styles.heroSearchText}>{language === 'so' ? 'Raadi cunto ama maqaayad' : 'Search food or restaurants'}</Text>
            <Icon name="arrow-right" size={17} color={C.red} />
          </Pressable>
        </View>
        <View style={styles.heroArt}><Text style={styles.heroEmoji}>🍛</Text><Text style={styles.heroEmojiSmall}>🥘</Text></View>
      </View>

      {activeOrder ? (
        <Pressable
          style={styles.activeOrderCard}
          onPress={() => router.push({ pathname: '/(customer)/order/[id]' as any, params: { id: activeOrder.id } })}
          accessibilityRole="button"
          accessibilityLabel="Track your active order"
        >
          <View style={styles.activeOrderIcon}><Icon name="bag" size={22} color={C.white} /></View>
          <View style={styles.activeOrderCopy}>
            <Text style={styles.activeOrderKicker}>YOUR ACTIVE ORDER</Text>
            <Text style={styles.activeOrderTitle}>Order {activeOrder.order_number}</Text>
            <Text style={styles.activeOrderHint}>Tap to view status, delivery PIN and live dasher location.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={C.white} />
        </Pressable>
      ) : null}

      <View style={styles.sectionHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{savedView ? (language === 'so' ? 'Meelaha aad kaydsatay' : 'Your saved stores') : (language === 'so' ? 'Ka hel agagaarkaaga' : 'Explore nearby')}</Text>
          <Text style={styles.sectionSub}>{savedView ? (language === 'so' ? 'Maqaayadaha aad calaamadisay' : 'Stores you have saved') : (language === 'so' ? 'Meelaha hadda kuu furan' : 'Places currently accepting orders')}</Text>
        </View>
        <Pressable onPress={() => router.push('/(customer)/search' as any)} style={styles.seeAll}>
          <Text style={styles.seeAllText}>{language === 'so' ? 'Dhammaan' : 'See all'}</Text>
          <Icon name="chevron-right" size={16} color={C.red} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={C.red} /><Text style={styles.loadingText}>{language === 'so' ? 'Waa la raadinayaa…' : 'Finding places near you…'}</Text></View>
      ) : restaurants.length ? (
        <View style={styles.restaurantList}>
          {restaurants.map((restaurant) => <RestaurantCard key={restaurant.id} restaurant={restaurant} catalog={catalog} coverHeight={174} />)}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Icon name="bag" size={25} color={C.red} /></View>
          <Text style={styles.emptyTitle}>{savedView ? (language === 'so' ? 'Weli ma kaydsan maqaayad' : 'No saved stores yet') : (language === 'so' ? 'Weli ma jiro dukaan furan' : 'No stores open here yet')}</Text>
          <Text style={styles.emptyText}>{savedView ? (language === 'so' ? 'Taabo calaamadda wadnaha si aad maqaayad u kaydsato.' : 'Tap the heart on a store to save it here.') : (language === 'so' ? 'Dooro magaalo kale si aad u aragto dukaamada halkaas yaal.' : 'Choose another city or town to browse available stores there.')}</Text>
          {!savedView ? <Pressable onPress={openLocation} style={styles.chooseButton}><Icon name="pin" size={16} color={C.white} /><Text style={styles.chooseText}>{language === 'so' ? 'Dooro magaalo' : 'Choose a city or town'}</Text></Pressable> : null}
        </View>
      )}

      <View style={styles.trustRow}>
        <Icon name="check-circle" size={16} color={C.green} />
        <Text style={styles.trustText}>{language === 'so' ? 'Goobtaada si toos ah ayaa loo ogaadaa. Waad beddeli kartaa wakhti kasta.' : 'Your location is detected automatically. You can change it anytime.'}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { paddingHorizontal: 16, paddingTop: 14, gap: 20 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locationButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
  pin: { width: 34, height: 34, borderRadius: 12, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: C.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  locationText: { color: C.ink, fontSize: 14, fontWeight: '900', marginTop: 2 },
  avatarButton: { width: 48, height: 48, borderRadius: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  hero: { minHeight: 218, backgroundColor: '#242832', borderRadius: 24, padding: 19, overflow: 'hidden', flexDirection: 'row', alignItems: 'center' },
  heroCopy: { flex: 1, zIndex: 2 },
  heroKicker: { color: '#FFB5A8', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  heroTitle: { color: C.white, fontSize: 27, lineHeight: 32, fontWeight: '900', marginTop: 9, maxWidth: 250 },
  heroSub: { color: 'rgba(255,255,255,0.72)', fontSize: 12, lineHeight: 18, marginTop: 7, maxWidth: 230 },
  heroSearch: { height: 44, backgroundColor: C.white, borderRadius: 13, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 17, maxWidth: 290 },
  heroSearchText: { flex: 1, color: C.ink2, fontSize: 12, fontWeight: '700' },
  heroArt: { width: 95, height: 130, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  heroEmoji: { fontSize: 76 },
  heroEmojiSmall: { fontSize: 32, position: 'absolute', right: -3, bottom: 0 },
  activeOrderCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#1F6B4A', borderRadius: 18, padding: 14 },
  activeOrderIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  activeOrderCopy: { flex: 1 },
  activeOrderKicker: { color: '#C8F3D9', fontSize: 8, fontWeight: '900', letterSpacing: 1.2 },
  activeOrderTitle: { color: C.white, fontSize: 14, fontWeight: '900', marginTop: 3 },
  activeOrderHint: { color: 'rgba(255,255,255,0.82)', fontSize: 10, lineHeight: 15, marginTop: 3 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionTitle: { color: C.ink, fontSize: 20, fontWeight: '900' },
  sectionSub: { color: C.muted, fontSize: 11, marginTop: 4 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { color: C.red, fontSize: 12, fontWeight: '900' },
  restaurantList: { gap: 14 },
  loading: { minHeight: 150, borderRadius: 18, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: C.muted, fontSize: 12 },
  emptyCard: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 20, padding: 20, alignItems: 'center' },
  emptyIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center', marginBottom: 11 },
  emptyTitle: { color: C.ink, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  emptyText: { color: C.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6, maxWidth: 270 },
  chooseButton: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: C.red, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, marginTop: 15 },
  chooseText: { color: C.white, fontSize: 12, fontWeight: '900' },
  trustRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 4 },
  trustText: { flex: 1, color: C.muted, fontSize: 11, lineHeight: 17 },
});
