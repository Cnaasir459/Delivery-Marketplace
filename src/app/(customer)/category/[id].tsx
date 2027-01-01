import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MarketplaceStoreCard } from '../../../components/MarketplaceStoreCard';
import { Icon } from '../../../components/Icon';
import { loadMarketplace, categoryEmoji, type MarketplaceCategory, type MarketplaceStore } from '../../../lib/marketplace';
import { useApp } from '../../../store/AppContext';
import { C } from '../../../theme';

export default function MarketplaceCategoryScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { browseLocation, language } = useApp();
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
    } finally {
      setLoading(false);
    }
  }, [browseLocation.city]);

  useEffect(() => { void load(); }, [load]);

  const category = categories.find((item) => item.id === id);
  const results = useMemo(() => stores.filter((store) => store.category_id === id), [stores, id]);

  const openStore = (store: MarketplaceStore) => {
    if (store.id === '00000000-0000-4000-8000-000000000501') {
      router.push({ pathname: '/restaurant/[id]' as any, params: { id: store.id } });
    } else {
      router.push({ pathname: '/store/[id]' as any, params: { id: store.id } });
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <Icon name="chevron-left" size={19} color={C.ink} />
        <Text style={styles.backText}>{language === 'so' ? 'Dib u noqo' : 'Back'}</Text>
      </Pressable>
      <View style={styles.hero}>
        <View style={styles.heroIcon}><Text style={{ fontSize: 34 }}>{categoryEmoji(id)}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{language === 'so' ? 'QAYBTA SUUQA' : 'MARKETPLACE CATEGORY'}</Text>
          <Text style={styles.title}>{category ? (language === 'so' ? category.name_so || category.name : category.name) : 'Category'}</Text>
          <Text style={styles.subtitle}>{browseLocation.city} · {results.length} {language === 'so' ? 'dukaan' : 'stores'}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.state}><ActivityIndicator color={C.red} /><Text style={styles.stateText}>{language === 'so' ? 'Waa la soo rarayaa…' : 'Loading stores…'}</Text></View>
      ) : error ? (
        <View style={styles.empty}>
          <Icon name="wifi-off" size={27} color={C.muted} />
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Xogta lama heli karo' : 'Marketplace unavailable'}</Text>
          <Text style={styles.emptyText}>{language === 'so' ? 'Fadlan mar kale isku day.' : 'We could not load stores right now. Check your connection and retry.'}</Text>
          <Pressable onPress={load} style={styles.retry}><Text style={styles.retryText}>{language === 'so' ? 'Isku day' : 'Try again'}</Text></Pressable>
        </View>
      ) : results.length ? (
        <View style={{ gap: 13 }}>
          {results.map((store) => (
            <MarketplaceStoreCard key={store.id} store={store} category={category} language={language} onPress={() => openStore(store)} />
          ))}
        </View>
      ) : (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Text style={{ fontSize: 30 }}>{categoryEmoji(id)}</Text></View>
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Weli dukaan ma jiro' : 'No stores in this category yet'}</Text>
          <Text style={styles.emptyText}>
            {language === 'so'
              ? 'Ganacsiyada qaybtan ku jira wali lama diiwaangelin magaalada ' + browseLocation.city + '.'
              : 'No approved merchants in this category are serving ' + browseLocation.city + ' yet. Check back as local businesses join SomaliDash.'}
          </Text>
          <Pressable onPress={() => router.push('/(customer)/search' as any)} style={styles.retry}>
            <Text style={styles.retryText}>{language === 'so' ? 'Eeg dhammaan qaybaha' : 'Browse all categories'}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { padding: 16, paddingBottom: 36, gap: 17 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 40 },
  backText: { color: C.ink, fontSize: 13, fontWeight: '800' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: C.white, borderRadius: 19, borderWidth: 1, borderColor: C.line, padding: 15 },
  heroIcon: { width: 62, height: 62, borderRadius: 18, backgroundColor: '#FFF0E8', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  title: { color: C.ink, fontSize: 21, fontWeight: '900', marginTop: 4 },
  subtitle: { color: C.muted, fontSize: 11, marginTop: 4 },
  state: { minHeight: 160, backgroundColor: C.white, borderRadius: 17, alignItems: 'center', justifyContent: 'center', gap: 9 },
  stateText: { color: C.muted, fontSize: 12 },
  empty: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 22, alignItems: 'center', gap: 9 },
  emptyIcon: { width: 56, height: 56, borderRadius: 17, backgroundColor: '#F4F5F7', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: C.ink, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  emptyText: { color: C.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  retry: { backgroundColor: C.red, borderRadius: 12, paddingHorizontal: 15, paddingVertical: 11, marginTop: 4 },
  retryText: { color: C.white, fontSize: 12, fontWeight: '900' },
});
