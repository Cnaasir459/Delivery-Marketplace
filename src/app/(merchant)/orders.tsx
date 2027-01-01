import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { Header } from '../../components/Header';

type OrderItem = { id: string; name: string; quantity: number; unit_price: number };
type MerchantOrder = {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
  total: number;
  delivery_address: string | null;
  delivery_city: string | null;
  customer_note: string | null;
  order_items: OrderItem[];
};
type FilterKey = 'new' | 'preparing' | 'ready' | 'all';

const filters: { key: FilterKey; label: string }[] = [
  { key: 'new', label: 'New' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'all', label: 'All' },
];

const nextStep: Record<string, { status: string; label: string }> = {
  pending: { status: 'confirmed', label: 'Accept order' },
  confirmed: { status: 'preparing', label: 'Start preparing' },
  preparing: { status: 'ready', label: 'Mark ready' },
};

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    pending: 'New order',
    confirmed: 'Accepted',
    preparing: 'Preparing',
    ready: 'Ready for pickup',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };
  return labels[status] || status.replace(/_/g, ' ');
}

export default function MerchantOrders() {
  const { user, toast } = useApp();
  const [storeId, setStoreId] = useState('');
  const [storeError, setStoreError] = useState('');
  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [filter, setFilter] = useState<FilterKey>('new');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');

  const loadStore = useCallback(async () => {
    if (!user?.id) { setStoreError('Sign in with your merchant account.'); setLoading(false); return; }
    const { data, error } = await supabase.from('stores').select('id').eq('owner_id', user.id).maybeSingle();
    if (error || !data) {
      setStoreId('');
      setStoreError(error?.message || 'No store is linked to this merchant account yet.');
      setLoading(false);
      return;
    }
    setStoreError('');
    setStoreId(data.id);
  }, [user?.id]);

  const loadOrders = useCallback(async (refresh = false) => {
    if (!storeId) return;
    if (refresh) setRefreshing(true); else setLoading(true);
    const { data, error } = await supabase.from('orders')
      .select('id,order_number,status,created_at,total,delivery_address,delivery_city,customer_note,order_items(id,name,quantity,unit_price)')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) toast(error.message || 'Could not load store orders.', 'error');
    else setOrders((data || []) as unknown as MerchantOrder[]);
    setLoading(false);
    setRefreshing(false);
  }, [storeId, toast]);

  useEffect(() => { void loadStore(); }, [loadStore]);
  useEffect(() => {
    if (!storeId) return;
    void loadOrders();
    const channel = supabase.channel('merchant-orders-' + storeId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'store_id=eq.' + storeId }, () => { void loadOrders(true); })
      .subscribe();
    const timer = setInterval(() => { void loadOrders(true); }, 20000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [storeId, loadOrders]);

  const visibleOrders = useMemo(() => orders.filter((order) => {
    if (filter === 'new') return order.status === 'pending';
    if (filter === 'preparing') return ['confirmed', 'preparing'].includes(order.status);
    if (filter === 'ready') return order.status === 'ready';
    return true;
  }), [orders, filter]);

  const advance = async (order: MerchantOrder) => {
    const step = nextStep[order.status];
    if (!step || busyId) return;
    setBusyId(order.id);
    const { error } = await supabase.rpc('transition_order_status', {
      target_order_id: order.id,
      next_status: step.status,
    });
    setBusyId('');
    if (error) {
      toast(error.message || 'Could not update this order.', 'error');
      return;
    }
    toast('Order ' + order.order_number + ': ' + statusLabel(step.status).toLowerCase() + '.');
    await loadOrders(true);
  };

  if (user?.role && user.role !== 'merchant') return null;

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadOrders(true)} tintColor={C.red} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>STORE OPERATIONS</Text>
          <Text style={styles.title}>Orders</Text>
          <Text style={styles.subtitle}>Accept incoming orders and move each order through preparation.</Text>
        </View>

        {storeError ? <View style={styles.notice}><Text style={styles.noticeTitle}>Store not ready</Text><Text style={styles.noticeText}>{storeError}</Text><Pressable onPress={() => void loadStore()}><Text style={styles.retry}>Try again</Text></Pressable></View> : null}

        {!!storeId ? (
          <>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}><Text style={styles.summaryValue}>{orders.filter((o) => o.status === 'pending').length}</Text><Text style={styles.summaryLabel}>New</Text></View>
              <View style={styles.summaryCard}><Text style={styles.summaryValue}>{orders.filter((o) => ['confirmed', 'preparing'].includes(o.status)).length}</Text><Text style={styles.summaryLabel}>In preparation</Text></View>
              <View style={styles.summaryCard}><Text style={styles.summaryValue}>{orders.filter((o) => o.status === 'ready').length}</Text><Text style={styles.summaryLabel}>Ready</Text></View>
            </View>
            <View style={styles.filterRow}>
              {filters.map((item) => (
                <Pressable key={item.key} onPress={() => setFilter(item.key)} style={[styles.filter, filter === item.key && styles.filterActive]}>
                  <Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            {loading ? <View style={styles.state}><ActivityIndicator color={C.red} /><Text style={styles.stateText}>Loading orders…</Text></View> : null}
            {!loading && visibleOrders.length === 0 ? (
              <View style={styles.empty}><Text style={styles.emptyTitle}>Nothing in this queue</Text><Text style={styles.emptyText}>Orders will appear here as customers place them.</Text></View>
            ) : null}
            {visibleOrders.map((order) => {
              const step = nextStep[order.status];
              return (
                <View key={order.id} style={styles.orderCard}>
                  <View style={styles.orderTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.orderNumber}>Order {order.order_number}</Text>
                      <Text style={styles.orderDate}>{new Date(order.created_at).toLocaleString()}</Text>
                    </View>
                    <View style={[styles.statusPill, order.status === 'pending' && styles.statusNew, order.status === 'ready' && styles.statusReady]}>
                      <Text style={styles.statusText}>{statusLabel(order.status)}</Text>
                    </View>
                  </View>
                  <View style={styles.items}>
                    {(order.order_items || []).map((item) => (
                      <View key={item.id} style={styles.itemRow}>
                        <Text style={styles.itemName}>{item.quantity} × {item.name}</Text>
                        <Text style={styles.itemPrice}>${ (Number(item.unit_price) * item.quantity).toFixed(2) }</Text>
                      </View>
                    ))}
                  </View>
                  {order.delivery_address ? <Text style={styles.delivery}>Deliver to: {order.delivery_address}{order.delivery_city ? ', ' + order.delivery_city : ''}</Text> : null}
                  {order.customer_note ? <Text style={styles.note}>Customer note: {order.customer_note}</Text> : null}
                  <View style={styles.orderBottom}>
                    <Text style={styles.total}>Order total · ${ Number(order.total).toFixed(2) }</Text>
                    {step ? <Pressable disabled={busyId === order.id} onPress={() => void advance(order)} style={[styles.actionButton, busyId === order.id && styles.disabled]}><Text style={styles.actionText}>{busyId === order.id ? 'Saving…' : step.label}</Text></Pressable> : null}
                  </View>
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F7F9' },
  content: { padding: 16, paddingBottom: 112, gap: 13 },
  heading: { gap: 4, marginBottom: 3 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: C.ink, fontSize: 26, fontWeight: '900' },
  subtitle: { color: C.muted, fontSize: 11, lineHeight: 17 },
  notice: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 16, gap: 7 },
  noticeTitle: { color: C.ink, fontWeight: '900', fontSize: 14 },
  noticeText: { color: C.muted, fontSize: 11, lineHeight: 17 },
  retry: { color: C.red, fontSize: 12, fontWeight: '900', marginTop: 4 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: { flex: 1, backgroundColor: C.white, borderRadius: 13, borderWidth: 1, borderColor: C.line, padding: 12 },
  summaryValue: { color: C.ink, fontSize: 22, fontWeight: '900' },
  summaryLabel: { color: C.muted, fontSize: 9, marginTop: 3 },
  filterRow: { flexDirection: 'row', gap: 7 },
  filter: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center', backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
  filterActive: { backgroundColor: C.ink, borderColor: C.ink },
  filterText: { color: C.muted, fontSize: 10, fontWeight: '800' },
  filterTextActive: { color: C.white },
  state: { minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 8 },
  stateText: { color: C.muted, fontSize: 11 },
  empty: { alignItems: 'center', backgroundColor: C.white, borderRadius: 16, padding: 22 },
  emptyTitle: { color: C.ink, fontWeight: '900', fontSize: 14 },
  emptyText: { color: C.muted, fontSize: 11, marginTop: 5, textAlign: 'center' },
  orderCard: { backgroundColor: C.white, borderRadius: 17, borderWidth: 1, borderColor: C.line, padding: 14, gap: 11 },
  orderTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orderNumber: { color: C.ink, fontSize: 13, fontWeight: '900' },
  orderDate: { color: C.muted, fontSize: 9, marginTop: 3 },
  statusPill: { backgroundColor: C.bgSoft, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 6 },
  statusNew: { backgroundColor: '#FFF0E8' },
  statusReady: { backgroundColor: '#EAF7EF' },
  statusText: { color: C.ink2, fontSize: 9, fontWeight: '900' },
  items: { borderTopWidth: 1, borderTopColor: C.line2, borderBottomWidth: 1, borderBottomColor: C.line2, paddingVertical: 8, gap: 7 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  itemName: { flex: 1, color: C.ink2, fontSize: 11, fontWeight: '700' },
  itemPrice: { color: C.ink, fontSize: 11, fontWeight: '800' },
  delivery: { color: C.muted, fontSize: 10, lineHeight: 15 },
  note: { color: '#7A4D00', backgroundColor: '#FFF8E8', padding: 9, borderRadius: 9, fontSize: 10, lineHeight: 15 },
  orderBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  total: { color: C.ink, fontSize: 11, fontWeight: '900', flex: 1 },
  actionButton: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 10 },
  actionText: { color: C.white, fontSize: 10, fontWeight: '900' },
  disabled: { opacity: 0.5 },
});