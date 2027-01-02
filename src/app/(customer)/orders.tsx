import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { Icon } from '../../components/Icon';
import { C } from '../../theme';

type OrderRow = {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
  total: number;
  is_test_order: boolean;
  stores?: { name?: string } | null;
  deliveries?: Array<{ status: string }> | { status: string } | null;
};

const activeStates = ['offered', 'accepted', 'traveling_to_pickup', 'arrived_at_pickup', 'picked_up', 'traveling_to_customer'];

function deliveryOf(order: OrderRow) {
  return Array.isArray(order.deliveries) ? order.deliveries[0] : order.deliveries;
}

function statusText(order: OrderRow) {
  const status = deliveryOf(order)?.status || order.status;
  const labels: Record<string, string> = {
    offered: 'Finding a dasher',
    accepted: 'Dasher accepted',
    traveling_to_pickup: 'Dasher heading to store',
    arrived_at_pickup: 'Dasher at store',
    picked_up: 'Order picked up',
    traveling_to_customer: 'On the way to you',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    pending: 'Order received',
  };
  return labels[status] || status.replace(/_/g, ' ');
}

export default function CustomerOrdersScreen() {
  const { user } = useApp();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    if (!user?.id) { setOrders([]); setLoading(false); return; }
    const { data, error: queryError } = await supabase
      .from('orders')
      .select('id,order_number,status,created_at,total,is_test_order,stores(name),deliveries(status)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (queryError) setError(queryError.message);
    else { setOrders((data || []) as unknown as OrderRow[]); setError(''); }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void loadOrders();
    if (!user?.id) return;
    const channel = supabase.channel('customer-orders-list-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'customer_id=eq.' + user.id }, () => { void loadOrders(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => { void loadOrders(); })
      .subscribe();
    const refresh = setInterval(() => { void loadOrders(); }, 20000);
    return () => { clearInterval(refresh); void supabase.removeChannel(channel); };
  }, [loadOrders, user?.id]);

  const active = orders.filter((order) => activeStates.includes(deliveryOf(order)?.status || ''));
  const history = orders.filter((order) => !activeStates.includes(deliveryOf(order)?.status || ''));

  const renderOrder = (order: OrderRow) => {
    const delivery = deliveryOf(order);
    const isActive = Boolean(delivery && activeStates.includes(delivery.status));
    return (
      <Pressable key={order.id} style={styles.orderCard} onPress={() => router.push({ pathname: '/(customer)/order/[id]' as any, params: { id: order.id } })}>
        <View style={styles.orderIcon}><Icon name="bag" size={20} color={C.red} /></View>
        <View style={styles.orderCopy}>
          <Text style={styles.orderNumber}>Order {order.order_number}</Text>
          <Text style={styles.storeName}>{order.stores?.name || 'SomaliDash order'}</Text>
          <Text style={styles.orderStatus}>{statusText(order)}</Text>
          {order.is_test_order ? <Text style={styles.testOrder}>DEMO TEST · NO PAYMENT</Text> : null}
          <Text style={styles.orderDate}>{new Date(order.created_at).toLocaleString()}</Text>
        </View>
        <View style={styles.orderRight}>
          <Text style={styles.orderTotal}>{'$' + Number(order.total).toFixed(2)}</Text>
          {isActive ? <View style={styles.trackPill}><Text style={styles.trackText}>TRACK</Text></View> : <Icon name="chevron-right" size={18} color={C.muted} />}
        </View>
      </Pressable>
    );
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>SOMALIDASH</Text>
        <Text style={styles.title}>Your orders</Text>
        <Text style={styles.subtitle}>Track current deliveries and review previous orders.</Text>
      </View>
      {loading ? <View style={styles.empty}><ActivityIndicator color={C.red} /><Text style={styles.emptyText}>Loading your orders…</Text></View> : null}
      {!loading && error ? <View style={styles.empty}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { setLoading(true); void loadOrders(); }}><Text style={styles.retry}>Try again</Text></Pressable></View> : null}
      {!loading && !error && orders.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Icon name="bag" size={25} color={C.red} /></View>
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.emptyText}>When you place an order, its status and tracking details will appear here.</Text>
          <Pressable style={styles.browseButton} onPress={() => router.replace('/(customer)' as any)}><Text style={styles.browseText}>Browse stores</Text></Pressable>
        </View>
      ) : null}
      {active.length ? <><Text style={styles.sectionTitle}>In progress</Text>{active.map(renderOrder)}</> : null}
      {history.length ? <><Text style={styles.sectionTitle}>Order history</Text>{history.map(renderOrder)}</> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F8' },
  content: { padding: 16, paddingTop: 20, gap: 12 },
  header: { marginBottom: 8 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: C.ink, fontSize: 26, fontWeight: '900', marginTop: 5 },
  subtitle: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  sectionTitle: { color: C.ink, fontSize: 16, fontWeight: '900', marginTop: 12, marginBottom: 2 },
  orderCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line },
  orderIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  orderCopy: { flex: 1 },
  orderNumber: { color: C.ink, fontSize: 12, fontWeight: '900' },
  storeName: { color: C.muted, fontSize: 10, marginTop: 3 },
  orderStatus: { color: C.ink2, fontSize: 11, fontWeight: '800', marginTop: 5, textTransform: 'capitalize' },
  testOrder: { color: '#8A4B08', fontSize: 8, fontWeight: '900', marginTop: 4, letterSpacing: 0.4 },

  orderDate: { color: C.muted, fontSize: 9, marginTop: 3 },
  orderRight: { alignItems: 'flex-end', gap: 8 },
  orderTotal: { color: C.ink, fontSize: 12, fontWeight: '900' },
  trackPill: { backgroundColor: C.red50, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  trackText: { color: C.red, fontSize: 8, fontWeight: '900', letterSpacing: 0.6 },
  empty: { minHeight: 160, padding: 20, borderRadius: 18, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', gap: 9 },
  emptyIcon: { width: 52, height: 52, borderRadius: 17, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: C.ink, fontSize: 17, fontWeight: '900' },
  emptyText: { color: C.muted, fontSize: 11, textAlign: 'center', lineHeight: 17 },
  errorText: { color: C.red, fontSize: 11, textAlign: 'center' },
  retry: { color: C.red, fontSize: 12, fontWeight: '900' },
  browseButton: { backgroundColor: C.red, borderRadius: 11, paddingHorizontal: 15, paddingVertical: 10, marginTop: 4 },
  browseText: { color: C.white, fontSize: 11, fontWeight: '900' },
});
