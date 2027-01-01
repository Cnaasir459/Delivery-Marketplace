import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { C } from '../theme';
import { Header } from '../components/Header';
import { RestaurantCard } from '../components/RestaurantCard';
import { filterRestaurants, cityRestaurants } from '../lib/catalog';
import { useApp } from '../store/AppContext';
import { DEMO_CATEGORIES, DEMO_MARKET } from '../data/demo-market';
import { t } from '../lib/i18n';

export default function HomeScreen() {
  const { catalog, location, filters, setCategory, favorites, language } = useApp();
  const params = useLocalSearchParams<{ view?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList>(null);
  const [savedOnly, setSavedOnly] = useState(false);
  const [marketCategory, setMarketCategory] = useState('food');
  const cols = width >= 1200 ? 3 : width >= 900 ? 3 : width >= 600 ? 2 : 1;

  const city = catalog.CITIES.find((c) => c.id === location.cityId) || catalog.CITIES[0];
  const cityList = cityRestaurants(catalog, location.cityId);
  useEffect(() => {
    setSavedOnly(params.view === 'saved');
    if (params.view === 'saved') setCategory('all');
  }, [params.view, setCategory]);
  const filtered = useMemo(() => {
    const result = filterRestaurants(catalog, cityList, filters);
    return savedOnly ? result.filter((restaurant) => favorites.includes(restaurant.id)) : result;
  }, [catalog, cityList, favorites, filters, savedOnly]);

  const demoProducts = marketCategory === 'food' ? [] : DEMO_MARKET[marketCategory] || [];

  const selectCategory = (category: string) => {
    setSavedOnly(false);
    setMarketCategory('food');
    setCategory(category);
  };

  const selectMarketCategory = (category: string) => {
    setSavedOnly(false);
    setMarketCategory(category);
    setCategory('all');
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const goHome = () => {
    setSavedOnly(false);
    setMarketCategory('food');
    setCategory('all');
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const renderItem = ({ item }: { item: typeof filtered[number] }) => (
    <View style={{ width: `${100 / cols}%`, padding: 8 }}>
      <RestaurantCard restaurant={item} catalog={catalog} coverHeight={180} />
    </View>
  );

  return (
    <View style={styles.root}>
      <Header />
      <FlatList
        ref={listRef}
        data={marketCategory === 'food' ? filtered : []}
        renderItem={renderItem}
        keyExtractor={(r) => r.id}
        numColumns={cols}
        key={cols}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 92 }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🍽️</Text>
            <Text style={styles.emptyTitle}>No restaurants match your filters</Text>
            <Text style={styles.emptyText}>Try a different search or clear your filters.</Text>
          </View>
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <LinearGradient colors={['#FF3008', '#FF5A3D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.offerBanner}>
              <View style={styles.offerCopy}>
                <Text style={styles.offerEyebrow}>{language === 'so' ? 'CUNTADA MAXALIGA AH, OO LA GEYNA' : 'LOCAL FAVORITES, DELIVERED'}</Text>
                <Text style={styles.offerTitle}>{language === 'so' ? 'Cunto fiican. Qiimo wanaagsan.' : 'Good food. Great deals.'}</Text>
                <Text style={styles.offerText}>{language === 'so' ? 'Hel makhaayadaha aad ugu jeceshahay agagaarkaaga.' : 'Discover top-rated restaurants near you.'}</Text>
              </View>
              <View style={styles.offerArt}>
                <Text style={styles.offerEmoji}>🍔</Text>
                <View style={styles.offerSticker}>
                  <Text style={styles.offerStickerText}>20% OFF</Text>
                </View>
              </View>
            </LinearGradient>
            <View style={styles.marketHeading}>
              <Text style={styles.sectionTitle}>{t(language, 'explore')}</Text>
              <Text style={styles.seeAll}>{language === 'so' ? 'Daawo doorashada maxaliga ah' : 'Browse local picks'}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.marketCategories}>
              {DEMO_CATEGORIES.map((category) => {
                const active = marketCategory === category.id;
                return (
                  <Pressable
                    key={category.id}
                    onPress={() => category.id === 'food' ? selectMarketCategory('food') : selectMarketCategory(category.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.marketCard, { backgroundColor: category.color }, active && styles.marketCardActive]}
                  >
                    <Text style={styles.marketEmoji}>{category.emoji}</Text>
                    <Text style={[styles.marketLabel, active && styles.marketLabelActive]}>{category.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {marketCategory !== 'food' ? (
              <View>
                <View style={styles.demoHeading}>
                  <View>
                    <Text style={styles.demoTitle}>{DEMO_CATEGORIES.find((x) => x.id === marketCategory)?.label} demo collection</Text>
                    <Text style={styles.demoSub}>{demoProducts.length} curated picks · Demo marketplace</Text>
                  </View>
                  <View style={styles.demoPill}><Text style={styles.demoPillText}>Demo</Text></View>
                </View>
                <View style={styles.productGrid}>
                  {demoProducts.map((product) => (
                    <View key={product.id} style={styles.productCard}>
                      <View style={[styles.productArt, { backgroundColor: product.tint }]}>
                        {product.badge ? <View style={styles.productBadge}><Text style={styles.productBadgeText}>{product.badge}</Text></View> : null}
                        <Text style={styles.productEmoji}>{product.emoji}</Text>
                      </View>
                      <View style={styles.productBody}>
                        <Text style={styles.productBrand}>{product.brand}</Text>
                        <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
                        <View style={styles.productMeta}>
                          <Text style={styles.productPrice}>${product.price}</Text>
                          <Text style={styles.productRating}>★ {product.rating}</Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle} testID="catalog-title">
                  {savedOnly ? 'Your saved spots' : 'Restaurants near you'}
                </Text>
                <Text style={styles.sectionSub}>
                  {filtered.length} {filtered.length === 1 ? 'restaurant' : 'restaurants'} in {city.name}
                </Text>
              </View>
              {savedOnly ? (
                <Pressable onPress={goHome} accessibilityRole="button" style={styles.viewAllBtn}>
                  <Text style={styles.viewAllText}>View all</Text>
                </Pressable>
              ) : null}
            </View>
            {marketCategory === 'food' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Pressable
                onPress={() => selectCategory('all')}
                accessibilityRole="button"
                accessibilityState={{ selected: filters.category === 'all' && !savedOnly }}
                style={[styles.chip, filters.category === 'all' && !savedOnly && styles.chipActive]}
              >
                <Text style={[styles.chipText, filters.category === 'all' && !savedOnly && styles.chipTextActive]}>
                  ✨ All
                </Text>
              </Pressable>
              {Object.keys(catalog.CUISINES).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => selectCategory(k)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filters.category === k && !savedOnly }}
                  style={[styles.chip, filters.category === k && !savedOnly && styles.chipActive]}
                >
                  <Text style={[styles.chipText, filters.category === k && !savedOnly && styles.chipTextActive]}>
                    {catalog.CUISINES[k].emoji} {catalog.CUISINES[k].label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView> : null}
          </View>
        }
      />

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F7' },
  list: { paddingHorizontal: 8 },
  header: { paddingHorizontal: 14, paddingTop: 18, paddingBottom: 10 },
  offerBanner: { minHeight: 156, borderRadius: 22, padding: 20, marginBottom: 22, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  offerCopy: { flex: 1, paddingRight: 8 },
  offerEyebrow: { color: '#FFE7E2', fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginBottom: 6 },
  offerTitle: { color: C.white, fontSize: 25, fontWeight: '900', letterSpacing: -0.6 },
  offerText: { color: '#FFE7E2', fontSize: 13.5, lineHeight: 19, marginTop: 6 },
  offerArt: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  offerEmoji: { fontSize: 62 },
  offerSticker: { position: 'absolute', right: -2, bottom: 3, backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, transform: [{ rotate: '-7deg' }] },
  offerStickerText: { color: C.red, fontSize: 10, fontWeight: '900' },
  marketHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  seeAll: { color: C.muted, fontSize: 12.5, fontWeight: '700' },
  marketCategories: { gap: 10, paddingBottom: 20 },
  marketCard: { width: 112, height: 92, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'transparent', paddingHorizontal: 8 },
  marketCardActive: { borderColor: C.red, backgroundColor: C.red50 },
  marketEmoji: { fontSize: 25, marginBottom: 6 },
  marketLabel: { fontSize: 11, lineHeight: 14, fontWeight: '800', color: C.ink2, textAlign: 'center' },
  marketLabelActive: { color: C.ink },
  marketEmpty: { alignItems: 'center', backgroundColor: C.bgSofter, borderRadius: 22, padding: 24, marginBottom: 20, borderWidth: 1, borderColor: C.line },
  marketEmptyEmoji: { fontSize: 42, marginBottom: 8 },
  marketEmptyTitle: { fontSize: 20, fontWeight: '900', color: C.ink },
  marketEmptyText: { maxWidth: 360, textAlign: 'center', color: C.muted, lineHeight: 21, marginTop: 6 },
  marketEmptyButton: { backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, marginTop: 14 },
  marketEmptyButtonText: { color: C.white, fontWeight: '800', fontSize: 13 },
  demoHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  demoTitle: { fontSize: 21, fontWeight: '900', color: C.ink },
  demoSub: { fontSize: 13, color: C.muted, marginTop: 3 },
  demoPill: { backgroundColor: C.red50, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  demoPillText: { color: C.redDark, fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 18 },
  productCard: { width: '48%', minWidth: 150, flexGrow: 1, backgroundColor: C.white, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  productArt: { height: 145, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  productEmoji: { fontSize: 58 },
  productBadge: { position: 'absolute', left: 10, top: 10, backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  productBadgeText: { color: C.white, fontSize: 10, fontWeight: '900' },
  productBody: { padding: 12 },
  productBrand: { fontSize: 11, color: C.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  productName: { fontSize: 15, color: C.ink, fontWeight: '800', marginTop: 4, minHeight: 38 },
  productMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  productPrice: { fontSize: 18, color: C.ink, fontWeight: '900' },
  productRating: { fontSize: 12.5, color: C.ink2, fontWeight: '800' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionTitle: { fontSize: 25, fontWeight: '900', letterSpacing: -0.5, color: '#161616' },
  sectionSub: { fontSize: 14, color: C.muted, marginTop: 4 },
  viewAllBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: C.red50 },
  viewAllText: { color: C.redDark, fontWeight: '800', fontSize: 13 },
  chips: { flexDirection: 'row', gap: 8, paddingTop: 14, paddingBottom: 6, paddingRight: 16 },
  chip: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 13,
    backgroundColor: C.white,
  },
  chipActive: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontSize: 13.5, fontWeight: '700', color: C.ink2 },
  chipTextActive: { color: C.white },
  empty: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, paddingBottom: 40 },
  emptyEmoji: { fontSize: 50, marginBottom: 10 },
  emptyTitle: { fontSize: 21, fontWeight: '900', color: C.ink, marginBottom: 6 },
  emptyText: { fontSize: 14.5, color: C.muted, textAlign: 'center', lineHeight: 22 },
});
