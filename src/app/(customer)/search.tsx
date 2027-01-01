import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RestaurantCard } from '../../components/RestaurantCard';
import { Icon } from '../../components/Icon';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';

export default function CustomerSearchScreen() {
  const { catalog, browseLocation, openBrowseLocation, language } = useApp();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [storeIds, setStoreIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStores = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('stores').select('id')
      .eq('city', browseLocation.city).eq('status', 'approved').eq('is_open', true);
    setStoreIds(error ? [] : (data || []).map((row) => row.id));
    setLoading(false);
  }, [browseLocation.city]);

  useEffect(() => { void loadStores(); }, [loadStores]);

  const results = useMemo(() => catalog.RESTAURANTS.filter((r) => {
    if (!storeIds.includes(r.id)) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (r.name + ' ' + r.cuisine + ' ' + r.menu.flatMap((g) => g.items.map((it) => it.name)).join(' ')).toLowerCase().includes(q);
  }), [catalog.RESTAURANTS, query, storeIds]);

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 104 }]}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>{language === 'so' ? 'BAADHIDDA' : 'DISCOVER'}</Text>
        <Text style={styles.title}>{language === 'so' ? 'Maxaad raadineysaa?' : 'Find what you’re craving.'}</Text>
        <Text style={styles.subtitle}>{language === 'so' ? 'Raadi maqaayad, cunto, ama dooro magaalo kale.' : 'Search stores and dishes, or browse another city.'}</Text>
      </View>

      <View style={styles.searchBox}>
        <Icon name="search" size={19} color={C.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder={language === 'so' ? 'Raadi cunto ama maqaayad' : 'Restaurants, dishes, cuisines'} placeholderTextColor={C.muted} style={styles.input} returnKeyType="search" />
        {query ? <Pressable onPress={() => setQuery('')}><Icon name="close" size={17} color={C.muted} /></Pressable> : null}
      </View>

      <Pressable onPress={openBrowseLocation} style={styles.locationCard}>
        <View style={styles.locationIcon}><Icon name="pin" size={19} color={C.red} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.locationLabel}>{language === 'so' ? 'KA BAADHO MAGAALO AMA DEGMADA' : 'BROWSE BY CITY OR TOWN'}</Text>
          <Text style={styles.locationValue}>{browseLocation.town ? browseLocation.town + ', ' : ''}{browseLocation.city}, {browseLocation.state}</Text>
          <Text style={styles.locationHint}>{language === 'so' ? 'Taabo si aad u beddesho meesha aad wax ka dalbanayso.' : 'Choose where you want to see available stores.'}</Text>
        </View>
        <Icon name="chevron-right" size={19} color={C.ink} />
      </Pressable>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{language === 'so' ? 'Dukaamada laga heli karo' : 'Available in this area'}</Text>
        <Text style={styles.count}>{results.length}</Text>
      </View>
      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={C.red} /><Text style={styles.loadingText}>{language === 'so' ? 'Waa la raadinayaa…' : 'Searching this area…'}</Text></View>
      ) : results.length ? (
        <View style={{ gap: 14 }}>{results.map((r) => <RestaurantCard key={r.id} restaurant={r} catalog={catalog} coverHeight={170} />)}</View>
      ) : (
        <View style={styles.empty}>
          <Icon name="bag" size={27} color={C.muted} />
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Wax natiijo ah lama helin' : 'No matching stores yet'}</Text>
          <Text style={styles.emptyText}>{language === 'so' ? 'Isku day magaalo kale ama beddel erayga raadinta.' : 'Try another city or a different search.'}</Text>
          <Pressable onPress={openBrowseLocation} style={styles.choose}><Text style={styles.chooseText}>{language === 'so' ? 'Dooro magaalo ama degmo' : 'Choose a city or town'}</Text></Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { padding: 16, paddingTop: 22, gap: 17 },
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
  loading: { minHeight: 130, backgroundColor: C.white, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingText: { color: C.muted, fontSize: 12 },
  empty: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 23, alignItems: 'center', gap: 8 },
  emptyTitle: { color: C.ink, fontSize: 16, fontWeight: '900' },
  emptyText: { color: C.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  choose: { backgroundColor: C.red, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12, marginTop: 5 },
  chooseText: { color: C.white, fontSize: 12, fontWeight: '900' },
});
