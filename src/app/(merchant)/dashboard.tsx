import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { Header } from '../../components/Header';

type StoreRow = { id: string; name: string; status: string; is_open: boolean };
type OrderRow = { id: string; order_number: string; status: string; total: number; created_at: string };

function startOfLocalDay() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

export default function MerchantDashboard() {
  const { user } = useApp();
  const [needsStoreSetup, setNeedsStoreSetup] = useState(false);
  const [setupCity, setSetupCity] = useState('Mogadishu');
  const [creatingStore, setCreatingStore] = useState(false);
  const [store, setStore] = useState<StoreRow | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [menuCount, setMenuCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (refresh = false) => {
    if (!user?.id) { setLoading(false); return; }
    if (refresh) setRefreshing(true); else setLoading(true);
    setError('');
    const { data: shop, error: shopError } = await supabase
      .from('stores')
      .select('id,name,status,is_open')
      .eq('owner_id', user.id)
      .maybeSingle();
    if (shopError || !shop) {
      setStore(null);
      setOrders([]);
      setMenuCount(0);
      if (shopError) {
        setNeedsStoreSetup(false);
        setError(shopError.message);
      } else {
        const { data: application, error: applicationError } = await supabase
          .from('merchant_applications')
          .select('application_status,application_data')
          .eq('user_id', user.id)
          .maybeSingle();
        if (applicationError) {
          setNeedsStoreSetup(false);
          setError(applicationError.message);
        } else if (application?.application_status === 'approved') {
          const applicationData = (application.application_data || {}) as Record<string, unknown>;
          const savedCity = String(applicationData.business_city || applicationData.city || '');
          setSetupCity(['Mogadishu', 'Afgoye', 'Wanlaweyn'].find((city) => city.toLowerCase() === savedCity.toLowerCase()) || 'Mogadishu');
          setNeedsStoreSetup(true);
          setError('');
        } else {
          setNeedsStoreSetup(false);
          setError('No approved merchant application was found for this signed-in account in the connected SomaliDash project.');
        }
      }
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setNeedsStoreSetup(false);
    setStore(shop as StoreRow);
    const [orderResult, menuResult] = await Promise.all([
      supabase.from('orders')
        .select('id,order_number,status,total,created_at')
        .eq('store_id', shop.id)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('menu_items')
        .select('id', { count: 'exact', head: true })
        .eq('store_id', shop.id),
    ]);
    if (orderResult.error) setError(orderResult.error.message);
    else setOrders((orderResult.data || []) as OrderRow[]);
    if (!menuResult.error) setMenuCount(menuResult.count || 0);
    setLoading(false);
    setRefreshing(false);
  }, [user?.id]);

  const createStore = async () => {
    if (creatingStore) return;
    setCreatingStore(true);
    const { error: createError } = await supabase.rpc('create_merchant_store', {
      p_business_city: setupCity,
    });
    setCreatingStore(false);
    if (createError) {
      setError(createError.message || 'Could not finish store setup.');
      return;
    }
    setNeedsStoreSetup(false);
    await load(true);
  };

  useEffect(() => { void load(); }, [load]);

  const toggleStore = async () => {
    if (!store || !user?.id || store.status !== 'approved') return;
    const nextOpen = !store.is_open;
    const { error: updateError } = await supabase
      .from('stores')
      .update({ is_open: nextOpen })
      .eq('id', store.id)
      .eq('owner_id', user.id);
    if (updateError) {
      setError(updateError.message || 'Could not update store availability.');
      return;
    }
    setStore({ ...store, is_open: nextOpen });
  };

  const todayOrders = orders.filter((order) => order.created_at >= startOfLocalDay());
  const pendingOrders = orders.filter((order) => order.status === 'pending');
  const grossOrderValue = todayOrders
    .filter((order) => order.status !== 'cancelled')
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  if (user?.role && user.role !== 'merchant') return null;

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={C.red} />}
        contentContainerStyle={styles.content}
      >
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>MERCHANT WORKSPACE</Text>
          <Text style={styles.title}>Good day, {user?.name?.split(' ')[0] || 'Merchant'}</Text>
          <Text style={styles.subtitle}>{store?.name || 'Your business overview'}</Text>
        </View>

        {loading ? (
          <View style={styles.state}><ActivityIndicator color={C.red} /><Text style={styles.stateText}>Loading your business data…</Text></View>
        ) : error ? (
          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>Merchant account needs attention</Text>
            <Text style={styles.noticeText}>{error}</Text>
            <Pressable onPress={() => void load(true)} style={styles.secondaryButton}><Text style={styles.secondaryText}>Try again</Text></Pressable>
          </View>
        ) : needsStoreSetup ? (
          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>Finish setting up your store</Text>
            <Text style={styles.noticeText}>Your merchant application is approved. Choose the city where your business operates. SomaliDash will create the store under this merchant account; you can set the exact pickup pin in Store Settings afterward.</Text>
            <View style={styles.cityChoices}>
              {['Mogadishu', 'Afgoye', 'Wanlaweyn'].map((city) => (
                <Pressable key={city} onPress={() => setSetupCity(city)} style={[styles.cityChoice, setupCity === city && styles.cityChoiceActive]}>
                  <Text style={[styles.cityChoiceText, setupCity === city && styles.cityChoiceTextActive]}>{city}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable disabled={creatingStore} onPress={() => void createStore()} style={[styles.secondaryButton, creatingStore && { opacity: 0.6 }]}>
              <Text style={styles.secondaryText}>{creatingStore ? 'Creating store…' : 'Create my store'}</Text>
            </Pressable>
          </View>
        ) : store ? (
          <>
            <View style={styles.statusCard}>
              <View style={[styles.statusDot, store.is_open && styles.statusDotOpen]} />
              <View style={styles.statusCopy}>
                <Text style={styles.statusTitle}>{store.is_open ? 'Your store is open' : 'Your store is closed'}</Text>
                <Text style={styles.statusText}>{store.status === 'approved' ? 'Store approved · Customers can see your listing when open.' : 'Store status: ' + store.status}</Text>
              </View>
              <Pressable
                disabled={store.status !== 'approved'}
                onPress={() => void toggleStore()}
                style={[styles.statusToggle, store.status !== 'approved' && { opacity: 0.45 }]}
              >
                <Text style={styles.statusToggleText}>{store.status !== 'approved' ? 'PENDING' : store.is_open ? 'Close store' : 'Open store'}</Text>
              </Pressable>
            </View>

            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Orders today</Text>
                <Text style={styles.statValue}>{todayOrders.length}</Text>
                <Text style={styles.statHint}>Orders received today</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>New orders</Text>
                <Text style={styles.statValue}>{pendingOrders.length}</Text>
                <Text style={styles.statHint}>Waiting for your response</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Gross order value</Text>
                <Text style={styles.statValue}>${ grossOrderValue.toFixed(2) }</Text>
                <Text style={styles.statHint}>Not confirmed payouts</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Menu items</Text>
                <Text style={styles.statValue}>{menuCount}</Text>
                <Text style={styles.statHint}>Products in your menu</Text>
              </View>
            </View>

            <View style={styles.warning}>
              <Text style={styles.warningTitle}>Payment settlement is not connected yet</Text>
              <Text style={styles.warningText}>These figures show order totals only. They are not proof of collected payments or available payouts.</Text>
            </View>

            <View style={styles.sectionHeader}>
              <View><Text style={styles.sectionTitle}>Recent orders</Text><Text style={styles.sectionHint}>Latest activity from your store</Text></View>
              <Pressable onPress={() => router.push('/(merchant)/orders')}><Text style={styles.link}>View all</Text></Pressable>
            </View>
            {orders.length ? orders.slice(0, 5).map((order) => (
              <View key={order.id} style={styles.orderRow}>
                <View style={styles.orderCopy}>
                  <Text style={styles.orderNumber}>Order {order.order_number}</Text>
                  <Text style={styles.orderDate}>{new Date(order.created_at).toLocaleString()}</Text>
                </View>
                <View style={styles.orderRight}>
                  <Text style={styles.orderTotal}>${ Number(order.total).toFixed(2) }</Text>
                  <Text style={styles.orderStatus}>{order.status.replace(/_/g, ' ')}</Text>
                </View>
              </View>
            )) : <View style={styles.empty}><Text style={styles.emptyTitle}>No orders yet</Text><Text style={styles.emptyText}>New customer orders will appear here.</Text></View>}

            <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Manage your store</Text></View>
            <View style={styles.actions}>
              <Pressable style={styles.action} onPress={() => router.push('/(merchant)/orders')}><Text style={styles.actionTitle}>Orders</Text><Text style={styles.actionText}>Review and prepare incoming orders</Text></Pressable>
              <Pressable style={styles.action} onPress={() => router.push('/(merchant)/products')}><Text style={styles.actionTitle}>Menu and products</Text><Text style={styles.actionText}>Add items, change prices and availability</Text></Pressable>
              <Pressable style={styles.action} onPress={() => router.push('/(merchant)/settings')}><Text style={styles.actionTitle}>Store settings</Text><Text style={styles.actionText}>Manage your shop details and pickup pin</Text></Pressable>
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F7F9' },
  content: { padding: 16, paddingBottom: 112, gap: 14 },
  heading: { gap: 4, marginBottom: 4 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.3 },
  title: { color: C.ink, fontSize: 26, fontWeight: '900' },
  subtitle: { color: C.muted, fontSize: 12 },
  state: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 10 },
  stateText: { color: C.muted, fontSize: 12 },
  notice: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 18, gap: 9 },
  noticeTitle: { color: C.ink, fontSize: 17, fontWeight: '900' },
  noticeText: { color: C.muted, fontSize: 12, lineHeight: 18 },
  cityChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  cityChoice: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  cityChoiceActive: { borderColor: C.red, backgroundColor: C.red50 },
  cityChoiceText: { color: C.ink2, fontSize: 11, fontWeight: '800' },
  cityChoiceTextActive: { color: C.redInk },

  secondaryButton: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, backgroundColor: C.bgSoft, borderRadius: 11, marginTop: 4 },
  secondaryText: { color: C.ink, fontWeight: '800', fontSize: 12 },
  statusCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14 },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.muted2 },
  statusDotOpen: { backgroundColor: C.green },
  statusCopy: { flex: 1 },
  statusTitle: { color: C.ink, fontSize: 13, fontWeight: '900' },
  statusText: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  statusToggle: { backgroundColor: C.red50, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  statusToggleText: { color: C.redInk, fontSize: 9, fontWeight: '900' },
  statusTag: { color: C.green, fontSize: 9, fontWeight: '900' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48%', flexGrow: 1, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, minHeight: 112 },
  statLabel: { color: C.muted, fontSize: 10, fontWeight: '800' },
  statValue: { color: C.ink, fontSize: 24, fontWeight: '900', marginTop: 8 },
  statHint: { color: C.muted2, fontSize: 9, marginTop: 4 },
  warning: { backgroundColor: '#FFF8E8', borderRadius: 14, padding: 13, gap: 4 },
  warningTitle: { color: '#7A4D00', fontSize: 11, fontWeight: '900' },
  warningText: { color: '#856B3D', fontSize: 10, lineHeight: 15 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  sectionTitle: { color: C.ink, fontSize: 17, fontWeight: '900' },
  sectionHint: { color: C.muted, fontSize: 10, marginTop: 3 },
  link: { color: C.red, fontSize: 11, fontWeight: '900' },
  orderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 13, padding: 12 },
  orderCopy: { flex: 1 },
  orderNumber: { color: C.ink, fontSize: 12, fontWeight: '900' },
  orderDate: { color: C.muted, fontSize: 9, marginTop: 4 },
  orderRight: { alignItems: 'flex-end', gap: 4 },
  orderTotal: { color: C.ink, fontSize: 12, fontWeight: '900' },
  orderStatus: { color: C.muted, fontSize: 9, textTransform: 'capitalize' },
  empty: { backgroundColor: C.white, borderRadius: 14, padding: 18, alignItems: 'center' },
  emptyTitle: { color: C.ink, fontWeight: '900', fontSize: 13 },
  emptyText: { color: C.muted, fontSize: 10, marginTop: 4 },
  actions: { gap: 9 },
  action: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14, gap: 4 },
  actionTitle: { color: C.ink, fontSize: 13, fontWeight: '900' },
  actionText: { color: C.muted, fontSize: 10 },
});