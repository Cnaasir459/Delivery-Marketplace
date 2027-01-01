import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../../components/Icon';
import { supabase } from '../../../lib/supabase';
import { C } from '../../../theme';

type LiveOrder = {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
  delivery_address: string;
  delivery_city: string;
  delivery_town: string | null;
  delivery_region: string | null;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  subtotal: number;
  delivery_fee: number;
  total: number;
  customer_note: string | null;
  stores?: { name?: string; address?: string } | null;
  order_items?: Array<{ name: string; quantity: number; unit_price: number }>;
  deliveries?: Array<{ id: string; status: string; dasher_id: string | null }> | { id: string; status: string; dasher_id: string | null } | null;
};

type Coordinates = { latitude: number; longitude: number; updated_at?: string };

export default function CustomerOrderScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<LiveOrder | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [pinError, setPinError] = useState('');
  const [dasherId, setDasherId] = useState<string | null>(null);
  const [dasherLocation, setDasherLocation] = useState<Coordinates | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDasherLocation = useCallback(async (targetDasherId: string) => {
    const { data, error: locationError } = await supabase
      .from('dasher_locations')
      .select('latitude,longitude,updated_at')
      .eq('dasher_id', targetDasherId)
      .maybeSingle();
    if (!locationError && data) setDasherLocation(data as Coordinates);
  }, []);

  const load = useCallback(async () => {
    if (!id) { setError('Missing order ID.'); setLoading(false); return; }
    const { data, error: fetchError } = await supabase.from('orders')
      .select('id,order_number,status,created_at,delivery_address,delivery_city,delivery_town,delivery_region,delivery_latitude,delivery_longitude,subtotal,delivery_fee,total,customer_note,stores(name,address),order_items(name,quantity,unit_price),deliveries(id,status,dasher_id)')
      .eq('id', id).maybeSingle();
    if (fetchError || !data) {
      setError(fetchError?.message || 'Order not found.');
      setLoading(false);
      return;
    }
    const live = data as unknown as LiveOrder;
    setOrder(live);
    const delivery = Array.isArray(live.deliveries) ? live.deliveries[0] : live.deliveries;
    if (delivery?.id) {
      const { data: pinRow, error: pinFetchError } = await supabase
        .from('delivery_pins').select('pin').eq('delivery_id', delivery.id).maybeSingle();
      setPin(pinRow?.pin || null);
      setPinError(pinFetchError?.message || (!pinRow?.pin ? 'The delivery PIN is not available yet. Refresh this order to try again.' : ''));
    } else {
      setPin(null);
      setPinError('A delivery record has not been created for this order yet.');
    }
    setDasherId(delivery?.dasher_id || null);
    if (delivery?.dasher_id) await loadDasherLocation(delivery.dasher_id);
    else setDasherLocation(null);
    setLoading(false);
  }, [id, loadDasherLocation]);

  useEffect(() => {
    void load();
    if (!id) return;
    const channel = supabase.channel('customer-order-' + id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'id=eq.' + id }, () => { void load(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries', filter: 'order_id=eq.' + id }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id, load]);

  useEffect(() => {
    if (!dasherId) return;
    const refreshLocation = setInterval(() => { void loadDasherLocation(dasherId); }, 10000);
    return () => clearInterval(refreshLocation);
  }, [dasherId, loadDasherLocation]);

  useEffect(() => {
    if (!dasherId) return;
    const channel = supabase.channel('customer-dasher-location-' + dasherId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dasher_locations', filter: 'dasher_id=eq.' + dasherId }, (payload) => {
        const next = payload.new as Coordinates;
        if (typeof next.latitude === 'number' && typeof next.longitude === 'number') setDasherLocation(next);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [dasherId]);

  const delivery = order ? (Array.isArray(order.deliveries) ? order.deliveries[0] : order.deliveries) : null;
  const deliveryStatus = delivery?.status || 'offered';
  const statusLabel: Record<string, string> = {
    offered: 'Finding a dasher', accepted: 'Dasher accepted', traveling_to_pickup: 'Dasher heading to store',
    arrived_at_pickup: 'Dasher at store', picked_up: 'Order picked up', traveling_to_customer: 'On the way to you',
    delivered: 'Delivered', cancelled: 'Cancelled',
  };
  const status = statusLabel[deliveryStatus] || deliveryStatus.replace(/_/g, ' ');

  const customerCoordinates = useMemo(() => {
    if (!order || order.delivery_latitude == null || order.delivery_longitude == null) return null;
    return { latitude: order.delivery_latitude, longitude: order.delivery_longitude };
  }, [order]);
  const mapCenter = dasherLocation || customerCoordinates;
  const openMap = () => {
    if (!mapCenter) return;
    void Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + mapCenter.latitude + ',' + mapCenter.longitude);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={C.red} /><Text style={styles.muted}>Loading your order…</Text></View>;
  if (!order) return <View style={styles.center}><Text style={styles.errorTitle}>Order unavailable</Text><Text style={styles.muted}>{error}</Text><Pressable onPress={() => router.replace('/(customer)' as any)} style={styles.primary}><Text style={styles.primaryText}>Back to home</Text></Pressable></View>;

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]} showsVerticalScrollIndicator={false}>
      <View style={styles.success}><View style={styles.successIcon}><Icon name="check" size={25} color={C.white} /></View><Text style={styles.kicker}>ORDER PLACED</Text><Text style={styles.successTitle}>Your order has been received.</Text><Text style={styles.successMuted}>We will keep this page updated as your delivery progresses.</Text></View>
      <View style={styles.card}>
        <Text style={styles.label}>ORDER NUMBER</Text><Text style={styles.orderNumber}>{order.order_number}</Text>
        <View style={styles.statusRow}><View style={styles.liveDot} /><View style={{ flex: 1 }}><Text style={styles.statusTitle}>{status}</Text><Text style={styles.mutedSmall}>Live delivery status</Text></View><Icon name="clock" size={17} color={C.red} /></View>
        <View style={styles.rule} />
        <Text style={styles.sectionTitle}>{order.stores?.name || 'Store'}</Text>
        <Text style={styles.muted}>{order.stores?.address || ''}</Text>
        <Text style={styles.sectionTitle}>Delivery address</Text>
        <Text style={styles.bodyText}>{[order.delivery_address, order.delivery_town, order.delivery_city, order.delivery_region].filter(Boolean).join(', ')}</Text>
        {order.customer_note ? <Text style={styles.note}>Note: {order.customer_note}</Text> : null}
      </View>

      <View style={styles.card}>
        <View style={styles.mapHeader}><Text style={styles.sectionTitle}>Live delivery tracking</Text><View style={styles.liveBadge}><View style={styles.liveDotSmall} /><Text style={styles.liveBadgeText}>LIVE</Text></View></View>
        {mapCenter ? (
          Platform.OS === 'ios' ? (
            <MapView
              style={styles.map}
              region={{ latitude: mapCenter.latitude, longitude: mapCenter.longitude, latitudeDelta: 0.018, longitudeDelta: 0.018 }}
              showsCompass
              showsScale
              toolbarEnabled={false}
            >
              {customerCoordinates ? <Marker coordinate={customerCoordinates} title="Your delivery address" pinColor="#E23B35" /> : null}
              {dasherLocation ? <Marker coordinate={dasherLocation} title="Your dasher" description="Live location" pinColor="#246BCE" /> : null}
            </MapView>
          ) : (
            <View style={styles.mapFallback}>
              <Icon name="map-pin" size={24} color={C.red} />
              <Text style={styles.bodyText}>{dasherLocation ? 'Your dasher’s latest coordinates are available.' : 'Your delivery address coordinates are saved.'}</Text>
              <Text style={styles.coordinates}>{mapCenter.latitude.toFixed(5)}, {mapCenter.longitude.toFixed(5)}</Text>
              <Pressable onPress={openMap} style={styles.mapButton}><Text style={styles.mapButtonText}>Open map</Text></Pressable>
            </View>
          )
        ) : (
          <View style={styles.mapFallback}>
            <Icon name="map-pin" size={24} color={C.muted} />
            <Text style={styles.bodyText}>{dasherId ? 'Waiting for your dasher’s first location update…' : 'Map tracking starts when a dasher accepts your delivery.'}</Text>
            <Text style={styles.mutedSmall}>Allow location access at checkout to save your delivery pin.</Text>
          </View>
        )}
        <Text style={styles.mutedSmall}>{dasherLocation ? 'Dasher location last updated ' + new Date(dasherLocation.updated_at || Date.now()).toLocaleTimeString() : 'The dasher’s position will appear after they accept and share their location.'}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Your items</Text>
        {(order.order_items || []).map((item, index) => <View key={index} style={styles.itemRow}><Text style={styles.bodyText}>{item.quantity} × {item.name}</Text><Text style={styles.bodyText}>{'$' + Number(item.unit_price * item.quantity).toFixed(2)}</Text></View>)}
        <View style={styles.rule} />
        <View style={styles.itemRow}><Text style={styles.bodyText}>Subtotal</Text><Text style={styles.bodyText}>{'$' + Number(order.subtotal).toFixed(2)}</Text></View>
        <View style={styles.itemRow}><Text style={styles.bodyText}>Delivery</Text><Text style={styles.bodyText}>{'$' + Number(order.delivery_fee).toFixed(2)}</Text></View>
        <View style={styles.itemRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalLabel}>{'$' + Number(order.total).toFixed(2)}</Text></View>
      </View>
      {deliveryStatus !== 'delivered' ? (
        <View style={styles.pinCard}>
          <Text style={styles.pinLabel}>DELIVERY CONFIRMATION PIN</Text>
          {pin ? <><Text style={styles.pin}>{pin}</Text><Text style={styles.pinHint}>Share this PIN with your dasher only when your order arrives.</Text></> : <><Text style={styles.pinMissing}>{pinError || 'Loading your delivery PIN…'}</Text><Pressable onPress={() => { setLoading(true); void load(); }} style={styles.refreshPin}><Text style={styles.refreshPinText}>Refresh PIN</Text></Pressable></>}
        </View>
      ) : null}
      <Pressable onPress={() => router.replace('/(customer)' as any)} style={styles.primary}><Text style={styles.primaryText}>Continue browsing</Text></Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { padding: 16, paddingTop: 20, gap: 13 },
  center: { flex: 1, backgroundColor: '#F7F7F8', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  success: { backgroundColor: '#242832', borderRadius: 22, padding: 20, gap: 7 },
  successIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  kicker: { color: '#FFB7A8', fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  successTitle: { color: C.white, fontSize: 22, fontWeight: '900' },
  errorTitle: { color: C.ink, fontSize: 22, fontWeight: '900' },
  successMuted: { color: 'rgba(255,255,255,0.72)', fontSize: 12, lineHeight: 18 },
  muted: { color: C.muted, fontSize: 12, lineHeight: 18 },
  mutedSmall: { color: C.muted, fontSize: 10, marginTop: 2 },
  card: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16, gap: 9 },
  label: { color: C.muted, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  orderNumber: { color: C.ink, fontSize: 21, fontWeight: '900' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.red50, borderRadius: 13, padding: 12, marginTop: 6 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.green },
  statusTitle: { color: C.ink, fontSize: 13, fontWeight: '900', textTransform: 'capitalize' },
  rule: { height: 1, backgroundColor: C.line, marginVertical: 4 },
  sectionTitle: { color: C.ink, fontSize: 14, fontWeight: '900', marginTop: 5 },
  bodyText: { color: C.ink2, fontSize: 12, lineHeight: 18 },
  note: { color: C.muted, fontSize: 11, marginTop: 4 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  totalLabel: { color: C.ink, fontSize: 14, fontWeight: '900' },
  mapHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EAF7EF', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  liveDotSmall: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
  liveBadgeText: { color: C.green, fontSize: 8, fontWeight: '900' },
  map: { height: 230, width: '100%', borderRadius: 13, overflow: 'hidden' },
  mapFallback: { minHeight: 150, backgroundColor: '#F1F3F5', borderRadius: 13, padding: 18, alignItems: 'center', justifyContent: 'center', gap: 8 },
  coordinates: { color: C.ink, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mapButton: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 15, paddingVertical: 9 },
  mapButtonText: { color: C.white, fontSize: 11, fontWeight: '900' },
  pinCard: { backgroundColor: '#EAF7EF', borderRadius: 18, padding: 16, alignItems: 'center', gap: 6 },
  pinLabel: { color: C.green, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  pin: { color: C.ink, fontSize: 32, fontWeight: '900', letterSpacing: 7 },
  pinHint: { color: '#47735A', fontSize: 10, textAlign: 'center' },
  pinMissing: { color: C.ink2, fontSize: 11, textAlign: 'center' },
  refreshPin: { paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#D7F0E0', borderRadius: 9 },
  refreshPinText: { color: C.green, fontSize: 10, fontWeight: '900' },
  primary: { backgroundColor: C.red, borderRadius: 13, padding: 14, alignItems: 'center' },
  primaryText: { color: C.white, fontSize: 13, fontWeight: '900' },
});
