import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MarketplaceStoreCard } from '../../components/MarketplaceStoreCard';
import { Icon } from '../../components/Icon';
import { useApp } from '../../store/AppContext';
import {
  categoryEmoji,
  categoryTint,
  loadMarketplace,
  type MarketplaceCategory,
  type MarketplaceStore,
} from '../../lib/marketplace';
import { C } from '../../theme';

export default function CustomerSearchScreen() {
  const { browseLocation, openBrowseLocation, language } = useApp();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [stores, setStores] = useState<MarketplaceStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const result = await loadMarketplace(browseLocation.city);
      setCategories(result.categories);
      setStores(result.stores);
    } catch {
      setError(true);
      setCategories([]);
      setStores([]);
    } finally {
      setLoading(false);
    }
  }, [browseLocation.city]);

  useEffect(() => { void load(); }, [load]);

  const results = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return stores.filter((store) => {
      if (selectedCategory !== 'all' && store.category_id !== selectedCategory) return false;
      if (!q) return true;
      const category = categories.find((item) => item.id === store.category_id);
      const productText = store.menu_items.map((item) =>
        [item.name, item.name_so || '', item.description || ''].join(' ')
      ).join(' ');
      const searchable = [
        store.name, store.description || '', store.address, store.city,
        category?.name || '', category?.name_so || '', productText,
      ].join(' ').toLocaleLowerCase();
      return searchable.includes(q);
    }).sort((a, b) => Number(b.is_open) - Number(a.is_open));
  }, [categories, query, selectedCategory, stores]);

  const openStore = (store: MarketplaceStore) => {
    if (store.id === '00000000-0000-4000-8000-000000000501') {
      router.push({ pathname: '/restaurant/[id]' as any, params: { id: store.id } });
    } else {
      router.push({ pathname: '/store/[id]' as any, params: { id: store.id } });
    }
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 104 }]}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>{language === 'so' ? 'BAADHIDDA SUUQA' : 'SOMALIDASH MARKETPLACE'}</Text>
        <Text style={styles.title}>{language === 'so' ? 'Maxaad raadineysaa?' : 'Find what you need.'}</Text>
        <Text style={styles.subtitle}>{language === 'so' ? 'Raadi dukaamo iyo alaab la heli karo.' : 'Search approved local stores and their live product listings.'}</Text>
      </View>

      <View style={styles.searchBox}>
        <Icon name="search" size={19} color={C.muted} />
        <TextInput value={query} onChangeText={setQuery}
          placeholder={language === 'so' ? 'Raadi alaab ama dukaan' : 'Search stores or products'}
          placeholderTextColor={C.muted} style={styles.input} returnKeyType="search" />
        {query ? <Pressable onPress={() => setQuery('')}><Icon name="close" size={17} color={C.muted} /></Pressable> : null}
      </View>

      <Pressable onPress={openBrowseLocation} style={styles.locationCard}>
        <View style={styles.locationIcon}><Icon name="pin" size={19} color={C.red} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.locationLabel}>{language === 'so' ? 'GOOBTA LAGA BAADHAYO' : 'BROWSING LOCATION'}</Text>
          <Text style={styles.locationValue}>{browseLocation.town ? browseLocation.town + ', ' : ''}{browseLocation.city}, {browseLocation.state}</Text>
          <Text style={styles.locationHint}>{language === 'so' ? 'Taabo si aad u beddesho goobta.' : 'Change the city or town to see other local merchants.'}</Text>
        </View>
        <Icon name="chevron-right" size={19} color={C.ink} />
      </Pressable>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{language === 'so' ? 'Qaybaha' : 'Categories'}</Text>
        <Text style={styles.count}>{categories.length}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Pressable onPress={() => setSelectedCategory('all')} style={[styles.chip, selectedCategory === 'all' && styles.chipActive]}>
          <Text style={[styles.chipText, selectedCategory === 'all' && styles.chipTextActive]}>{language === 'so' ? 'Dhammaan' : 'All'}</Text>
        </Pressable>
        {categories.map((category) => {
          const active = selectedCategory === category.id;
          return (
            <Pressable key={category.id} onPress={() => setSelectedCategory(active ? 'all' : category.id)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={styles.chipEmoji}>{categoryEmoji(category.id)}</Text>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{language === 'so' ? category.name_so || category.name : category.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{language === 'so' ? 'Ganacsiyada la heli karo' : 'Stores in this area'}</Text>
        <Text style={styles.count}>{results.length}</Text>
      </View>

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={C.red} /><Text style={styles.loadingText}>{language === 'so' ? 'Waa la raadinayaa…' : 'Searching live listings…'}</Text></View>
      ) : error ? (
        <View style={styles.empty}>
          <Icon name="wifi-off" size={27} color={C.muted} />
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Suuqa lama heli karo' : 'Marketplace unavailable'}</Text>
          <Text style={styles.emptyText}>{language === 'so' ? 'Fadlan mar kale isku day.' : 'Check your connection and try again.'}</Text>
          <Pressable onPress={load} style={styles.choose}><Text style={styles.chooseText}>{language === 'so' ? 'Isku day' : 'Try again'}</Text></Pressable>
        </View>
      ) : results.length ? (
        <View style={{ gap: 13 }}>
          {results.map((store) => (
            <MarketplaceStoreCard key={store.id} store={store}
              category={categories.find((category) => category.id === store.category_id)}
              language={language} onPress={() => openStore(store)} />
          ))}
        </View>
      ) : (
        <View style={styles.empty}>
          <Icon name="search" size={27} color={C.muted} />
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Natiijo lama helin' : 'No matching stores or products'}</Text>
          <Text style={styles.emptyText}>
            {query.trim()
              ? (language === 'so' ? 'Isku day eray kale ama qayb kale.' : 'Try another search term or category.')
              : (language === 'so' ? 'Qaybtan wali ganacsi lagama diiwaangelin ' + browseLocation.city + '.' : 'No approved merchants are listed for this category in ' + browseLocation.city + ' yet.')}
          </Text>
          {selectedCategory !== 'all' || query ? (
            <Pressable onPress={() => { setSelectedCategory('all'); setQuery(''); }} style={styles.choose}>
              <Text style={styles.chooseText}>{language === 'so' ? 'Nadiifi raadinta' : 'Clear filters'}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { padding: 16, paddingTop: 22, gap: 16 },
  heading: { gap: 5 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: C.ink, fontSize: 25, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: C.muted, fontSize: 12, lineHeight: 18 },
  searchBox: { minHeight: 52, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, borderRadius: 15, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, height: 50, color: C.ink, fontSize: 14, paddingVertical: 0, outlineStyle: 'none' } as object,
  locationCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: C.white, borderRadius: 17, borderWidth: 1, borderColor: C.line, padding: 13 },
  locationIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  locationLabel: { color: C.muted, fontSize: 8.5, fontWeight: '900', letterSpacing: 0.7 },
  locationValue: { color: C.ink, fontSize: 14, fontWeight: '900', marginTop: 3 },
  locationHint: { color: C.muted, fontSize: 10, marginTop: 3 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 },
  sectionTitle: { color: C.ink, fontSize: 17, fontWeight: '900' },
  count: { color: C.red, fontWeight: '900', fontSize: 12 },
  chips: { gap: 8, paddingRight: 12 },
  chip: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.white },
  chipActive: { backgroundColor: C.ink, borderColor: C.ink },
  chipEmoji: { fontSize: 14 },
  chipText: { color: C.ink, fontSize: 11, fontWeight: '800' },
  chipTextActive: { color: C.white },
  loading: { minHeight: 130, backgroundColor: C.white, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingText: { color: C.muted, fontSize: 12 },
  empty: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 23, alignItems: 'center', gap: 8 },
  emptyTitle: { color: C.ink, fontSize: 16, fontWeight: '900' },
  emptyText: { color: C.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  choose: { backgroundColor: C.red, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12, marginTop: 5 },
  chooseText: { color: C.white, fontSize: 12, fontWeight: '900' },
});
