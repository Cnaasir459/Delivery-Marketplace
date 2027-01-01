import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Icon } from '../../../components/Icon';
import { loadMarketplaceStore, categoryEmoji, categoryTint, type MarketplaceStore } from '../../../lib/marketplace';
import { useApp } from '../../../store/AppContext';
import { C } from '../../../theme';

export default function MarketplaceStoreScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { language } = useApp();
  const [store, setStore] = useState<MarketplaceStore | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setStore(await loadMarketplaceStore(id));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <Icon name="chevron-left" size={19} color={C.ink} />
        <Text style={styles.backText}>{language === 'so' ? 'Dib u noqo' : 'Back to marketplace'}</Text>
      </Pressable>

      {loading ? (
        <View style={styles.state}><ActivityIndicator color={C.red} /><Text style={styles.stateText}>{language === 'so' ? 'Waa la soo rarayaa…' : 'Loading store…'}</Text></View>
      ) : error ? (
        <View style={styles.state}>
          <Icon name="wifi-off" size={26} color={C.muted} />
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Xogta lama heli karo' : 'Store unavailable'}</Text>
          <Pressable onPress={load} style={styles.retry}><Text style={styles.retryText}>{language === 'so' ? 'Isku day' : 'Try again'}</Text></Pressable>
        </View>
      ) : !store ? (
        <View style={styles.state}>
          <Icon name="store" size={28} color={C.muted} />
          <Text style={styles.emptyTitle}>{language === 'so' ? 'Dukaan lama helin' : 'Store not found'}</Text>
        </View>
      ) : (
        <>
          <View style={[styles.hero, { backgroundColor: categoryTint(store.category_id) }]}>
            <Text style={styles.heroEmoji}>{categoryEmoji(store.category_id)}</Text>
            <View style={[styles.openBadge, !store.is_open && styles.closedBadge]}>
              <View style={[styles.dot, !store.is_open && styles.closedDot]} />
              <Text style={[styles.openText, !store.is_open && styles.closedText]}>{store.is_open ? (language === 'so' ? 'Furan' : 'Open') : (language === 'so' ? 'Xiran' : 'Closed')}</Text>
            </View>
          </View>
          <View style={styles.storeHead}>
            <Text style={styles.title}>{store.name}</Text>
            <Text style={styles.description}>{store.description || store.address}</Text>
            <View style={styles.metaRow}>
              <View style={styles.meta}><Icon name="pin" size={14} color={C.muted} /><Text style={styles.metaText}>{store.address}, {store.city}</Text></View>
              <View style={styles.meta}><Icon name="truck" size={14} color={C.muted} /><Text style={styles.metaText}>$ {Number(store.delivery_fee || 0).toFixed(2)} delivery</Text></View>
            </View>
          </View>

          <View style={styles.notice}>
            <Icon name="info" size={17} color={C.redInk} />
            <Text style={styles.noticeText}>
              {language === 'so'
                ? 'Dalab toos ah wali lama heli karo. Waxaan sugaynaa xaqiijinta lacag-bixinta.'
                : 'Browsing is available. Ordering from live stores will unlock when secure mobile-money payment verification is connected.'}
            </Text>
          </View>

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{language === 'so' ? 'Alaabta' : 'Products'}</Text>
            <Text style={styles.count}>{store.menu_items.length}</Text>
          </View>
          {store.menu_items.length ? store.menu_items.map((item) => (
            <View key={item.id} style={styles.product}>
              <View style={[styles.productArt, { backgroundColor: categoryTint(store.category_id) }]}>
                {item.image_url && /^https?:\/\//i.test(item.image_url) ? (
                  <Image source={{ uri: item.image_url }} style={styles.productImage} resizeMode="cover" />
                ) : (
                  <Text style={{ fontSize: 27 }}>{categoryEmoji(store.category_id)}</Text>
                )}
              </View>
              <View style={styles.productCopy}>
                <Text style={styles.productName}>{language === 'so' ? item.name_so || item.name : item.name}</Text>
                {item.description ? <Text style={styles.productDescription} numberOfLines={2}>{item.description}</Text> : null}
                <Text style={styles.price}>$ {Number(item.price).toFixed(2)}</Text>
              </View>
              {!item.is_available ? <Text style={styles.unavailable}>{language === 'so' ? 'Ma jiro' : 'Unavailable'}</Text> : null}
            </View>
          )) : (
            <View style={styles.emptyProducts}>
              <Icon name="package" size={25} color={C.muted} />
              <Text style={styles.emptyTitle}>{language === 'so' ? 'Alaab wali lama darin' : 'No products listed yet'}</Text>
              <Text style={styles.stateText}>{language === 'so' ? 'Dukaankani wali alaab ma soo gelin.' : 'This merchant has not published products yet.'}</Text>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { padding: 16, paddingBottom: 40, gap: 15 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, alignSelf: 'flex-start' },
  backText: { color: C.ink, fontSize: 13, fontWeight: '800' },
  state: { minHeight: 210, backgroundColor: C.white, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 10 },
  stateText: { color: C.muted, fontSize: 12 },
  hero: { height: 150, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  heroEmoji: { fontSize: 72 },
  openBadge: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  closedBadge: { backgroundColor: '#F2F3F5' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#15945C' },
  closedDot: { backgroundColor: C.muted },
  openText: { color: C.greenInk, fontSize: 11, fontWeight: '900' },
  closedText: { color: C.muted },
  storeHead: { gap: 6 },
  title: { color: C.ink, fontSize: 24, fontWeight: '900' },
  description: { color: C.muted, fontSize: 13, lineHeight: 19 },
  metaRow: { gap: 6, marginTop: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: C.body, fontSize: 11 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: C.red50, borderRadius: 14, padding: 12 },
  noticeText: { color: C.redInk, fontSize: 11, lineHeight: 17, fontWeight: '700', flex: 1 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 },
  sectionTitle: { color: C.ink, fontSize: 18, fontWeight: '900' },
  count: { color: C.red, fontSize: 12, fontWeight: '900' },
  product: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  productArt: { width: 76, height: 76, borderRadius: 13, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  productImage: { width: '100%', height: '100%' },
  productCopy: { flex: 1, gap: 4 },
  productName: { color: C.ink, fontSize: 13, fontWeight: '900' },
  productDescription: { color: C.muted, fontSize: 10.5, lineHeight: 15 },
  price: { color: C.ink, fontSize: 13, fontWeight: '900' },
  unavailable: { color: C.muted, fontSize: 9, fontWeight: '800' },
  emptyProducts: { alignItems: 'center', backgroundColor: C.white, borderRadius: 16, padding: 24, gap: 9 },
  emptyTitle: { color: C.ink, fontSize: 15, fontWeight: '900' },
  retry: { backgroundColor: C.red, borderRadius: 11, paddingHorizontal: 14, paddingVertical: 10 },
  retryText: { color: C.white, fontSize: 12, fontWeight: '900' },
});
