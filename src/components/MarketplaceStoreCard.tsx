import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from './Icon';
import { C } from '../theme';
import {
  categoryEmoji,
  categoryTint,
  storeProductCount,
  type MarketplaceCategory,
  type MarketplaceStore,
} from '../lib/marketplace';

type Props = {
  store: MarketplaceStore;
  category?: MarketplaceCategory;
  language: 'en' | 'so';
  onPress: () => void;
};

export function MarketplaceStoreCard({ store, category, language, onPress }: Props) {
  const count = storeProductCount(store);
  const isDemo = store.id === '00000000-0000-4000-8000-000000000501';
  const categoryName = category
    ? (language === 'so' ? category.name_so || category.name : category.name)
    : (language === 'so' ? 'Dukaan' : 'Store');

  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={'Open ' + store.name}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={[styles.art, { backgroundColor: categoryTint(store.category_id) }]}>
        <Text style={styles.emoji}>{categoryEmoji(store.category_id)}</Text>
        <View style={[styles.status, !store.is_open && styles.closed]}>
          <View style={[styles.dot, !store.is_open && styles.closedDot]} />
          <Text style={[styles.statusText, !store.is_open && styles.closedText]}>
            {store.is_open ? (language === 'so' ? 'Furan' : 'Open') : (language === 'so' ? 'Xiran' : 'Closed')}
          </Text>
        </View>
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>{store.name}</Text>
          <Icon name="chevron-right" size={17} color={C.muted} />
        </View>
        <Text style={styles.category} numberOfLines={1}>{categoryName}{isDemo ? ' · TEST' : ''}</Text>
        <Text style={styles.description} numberOfLines={2}>{store.description || store.address}</Text>
        <View style={styles.meta}>
          <View style={styles.metaItem}>
            <Icon name="bag" size={13} color={C.muted} />
            <Text style={styles.metaText}>{count} {language === 'so' ? 'alaab' : 'items'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="pin" size={13} color={C.muted} />
            <Text style={styles.metaText} numberOfLines={1}>{store.city}</Text>
          </View>
          <Text style={styles.fee}>$ {Number(store.delivery_fee || 0).toFixed(2)} {language === 'so' ? 'gaarsiin' : 'delivery'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  pressed: { opacity: 0.92, transform: [{ scale: 0.995 }] },
  art: { height: 108, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 47 },
  status: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FFFFFF' },
  closed: { backgroundColor: '#F3F4F6' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#15945C' },
  closedDot: { backgroundColor: C.muted },
  statusText: { color: '#146C45', fontSize: 10, fontWeight: '900' },
  closedText: { color: C.muted },
  body: { padding: 13, gap: 5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: C.ink, fontSize: 15, fontWeight: '900' },
  category: { color: C.redInk, fontSize: 10, fontWeight: '900', letterSpacing: 0.3 },
  description: { color: C.muted, fontSize: 11.5, lineHeight: 16, minHeight: 32 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: C.muted, fontSize: 10.5 },
  fee: { color: C.ink2, fontSize: 10.5, fontWeight: '800', marginLeft: 'auto' },
});
