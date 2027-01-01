import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';

type HistoryDelivery = {
  id: string;
  status: 'delivered' | 'cancelled' | string;
  created_at: string;
  delivered_at: string | null;
  orders?: { order_number?: string; delivery_address?: string; total?: number } | null;
};

export default function DasherHistory() {
  const { user, toast } = useApp();
  const [items, setItems] = useState<HistoryDelivery[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    const { data: profile, error: profileError } = await supabase.from('dasher_profiles')
      .select('id').eq('user_id', user.id).maybeSingle();
    if (profileError || !profile?.id) {
      toast(profileError?.message || 'Your dasher profile could not be found.', 'error');
      setItems([]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase.from('deliveries')
      .select('id,status,created_at,delivered_at,orders!inner(order_number,delivery_address,total)')
      .eq('dasher_id', profile.id)
      .in('status', ['delivered', 'cancelled'])
      .order('updated_at', { ascending: false });
    if (error) {
      toast(error.message || 'Could not load delivery history.', 'error');
      setItems([]);
    } else {
      setItems((data || []) as unknown as HistoryDelivery[]);
    }
    setLoading(false);
  }, [user?.id, toast]);

  useEffect(() => {
    void load();
    const channel = supabase.channel('dasher-history-' + (user?.id || 'current'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => { void load(); })
      .subscribe();
    const timer = setInterval(() => { void load(); }, 20000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [load, user?.id]);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>SOMALIDASH / DASHER</Text>
        <Text style={styles.title}>Delivery History</Text>
        <Text style={styles.subtitle}>Your completed and cancelled deliveries. Records are kept here after leaving Active.</Text>
        {loading ? <View style={styles.empty}><ActivityIndicator color={C.red} /></View> : null}
        {!loading && items.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="clock" size={28} color={C.muted} />
            <Text style={styles.emptyTitle}>No delivery history yet</Text>
            <Text style={styles.emptyText}>Completed and cancelled deliveries will appear here.</Text>
          </View>
        ) : null}
        {items.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.order}>{item.orders?.order_number || 'Order'}</Text>
              <View style={[styles.badge, item.status === 'delivered' ? styles.delivered : styles.cancelled]}>
                <Text style={styles.badgeText}>{item.status === 'delivered' ? 'DELIVERED' : 'CANCELLED'}</Text>
              </View>
            </View>
            <Text style={styles.address}>{item.orders?.delivery_address || 'Delivery address unavailable'}</Text>
            <View style={styles.row}>
              <Text style={styles.date}>{item.delivered_at ? new Date(item.delivered_at).toLocaleString() : new Date(item.created_at).toLocaleString()}</Text>
              <Text style={styles.total}>{'$' + Number(item.orders?.total || 0).toFixed(2)}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { padding: 18, paddingBottom: 120, gap: 12 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.3 },
  title: { color: C.ink, fontSize: 28, fontWeight: '900' },
  subtitle: { color: C.muted, fontSize: 12, lineHeight: 18, marginBottom: 8 },
  empty: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 22 },
  emptyTitle: { color: C.ink, fontSize: 15, fontWeight: '900' },
  emptyText: { color: C.muted, fontSize: 11, textAlign: 'center', lineHeight: 17 },
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14, gap: 9 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  order: { color: C.ink, fontSize: 15, fontWeight: '900' },
  badge: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  delivered: { backgroundColor: '#E7F6ED' },
  cancelled: { backgroundColor: '#FDECEC' },
  badgeText: { color: C.ink, fontSize: 8, fontWeight: '900' },
  address: { color: C.ink2, fontSize: 11, lineHeight: 16 },
  date: { color: C.muted, fontSize: 9, flex: 1 },
  total: { color: C.ink, fontSize: 13, fontWeight: '900' },
});
