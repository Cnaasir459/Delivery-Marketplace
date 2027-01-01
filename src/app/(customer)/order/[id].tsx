import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  subtotal: number;
  delivery_fee: number;
  total: number;
  customer_note: string | null;
  stores?: { name?: string; address?: string } | null;
  order_items?: Array<{ name: string; quantity: number; unit_price: number }>;
  deliveries?: Array<{ id: string; status: string }> | { id: string; status: string } | null;
};

export default function CustomerOrderScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<LiveOrder | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!id) { setError('Missing order ID.'); setLoading(false); return; }
    const { data, error: fetchError } = await supabase.from('orders')
      .select('id,order_number,status,created_at,delivery_address,delivery_city,delivery_town,delivery_region,subtotal,delivery_fee,total,customer_note,stores(name,address),order_items(name,quantity,unit_price),deliveries(id,status)')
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
      const { data: pinRow } = await supabase.from('delivery_pins').select('pin').eq('delivery_id', delivery.id).maybeSingle();
      setPin(pinRow?.pin || null);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
    if (!id) return;
    const channel = supabase.channel('customer-order-' + id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'id=eq.' + id }, () => { void load(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries', filter: 'order_id=eq.' + id }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id, load]);

  if (loading) return <View style={styles.center}><ActivityIndicator color={C.red} /><Text style={styles.muted}>Loading your order…</Text></View>;
  if (!order) return <View style={styles.center}><Text style={styles.errorTitle}>Order unavailable</Text><Text style={styles.muted}>{error}</Text><Pressable onPress={() => router.replace('/(customer)' as any)} style={styles.primary}><Text style={styles.primaryText}>Back to home</Text></Pressable></View>;

  const deliveryStatus = (Array.isArray(order.deliveries) ? order.deliveries[0]?.status : order.deliveries?.status) || 'offered';
  const statusLabel: Record<string, string> = {
    offered: 'Finding a dasher', accepted: 'Dasher accepted', traveling_to_pickup: 'Dasher heading to store',
    arrived_at_pickup: 'Dasher at store', picked_up: 'Order picked up', traveling_to_customer: 'On the way to you',
    delivered: 'Delivered', cancelled: 'Cancelled',
  };
  const status = statusLabel[deliveryStatus] || deliveryStatus.replace(/_/g, ' ');

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]} showsVerticalScrollIndicator={false}>
      <View style={styles.success}><View style={styles.successIcon}><Icon name="check" size={25} color={C.white} /></View><Text style={styles.kicker}>ORDER PLACED</Text><Text style={styles.successTitle}>Your test order is in.</Text><Text style={styles.successMuted}>No payment was taken. This order is now available to approved dashers.</Text></View>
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
        <Text style={styles.sectionTitle}>Your items</Text>
        {(order.order_items || []).map((item, index) => <View key={index} style={styles.itemRow}><Text style={styles.bodyText}>{item.quantity} × {item.name}</Text><Text style={styles.bodyText}>{'$' + Number(item.unit_price * item.quantity).toFixed(2)}</Text></View>)}
        <View style={styles.rule} />
        <View style={styles.itemRow}><Text style={styles.bodyText}>Subtotal</Text><Text style={styles.bodyText}>{'$' + Number(order.subtotal).toFixed(2)}</Text></View>
        <View style={styles.itemRow}><Text style={styles.bodyText}>Delivery</Text><Text style={styles.bodyText}>{'$' + Number(order.delivery_fee).toFixed(2)}</Text></View>
        <View style={styles.itemRow}><Text style={styles.totalLabel}>Total · demo</Text><Text style={styles.totalLabel}>{'$' + Number(order.total).toFixed(2)}</Text></View>
      </View>
      {pin ? <View style={styles.pinCard}><Text style={styles.pinLabel}>DELIVERY CONFIRMATION PIN</Text><Text style={styles.pin}>{pin}</Text><Text style={styles.pinHint}>Share this PIN with your dasher only when your order arrives.</Text></View> : null}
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
  pinCard: { backgroundColor: '#EAF7EF', borderRadius: 18, padding: 16, alignItems: 'center', gap: 6 },
  pinLabel: { color: C.green, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  pin: { color: C.ink, fontSize: 32, fontWeight: '900', letterSpacing: 7 },
  pinHint: { color: '#47735A', fontSize: 10, textAlign: 'center' },
  primary: { backgroundColor: C.red, borderRadius: 13, padding: 14, alignItems: 'center' },
  primaryText: { color: C.white, fontSize: 13, fontWeight: '900' },
});
