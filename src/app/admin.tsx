import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { supabase } from '../lib/supabase';
import { C } from '../theme';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';

type CountRow = { stores: number; merchants: number; dashers: number; orders: number };

export default function AdminScreen() {
  const { user } = useApp();
  const insets = useSafeAreaInsets();
  const [counts, setCounts] = useState<CountRow>({ stores: 0, merchants: 0, dashers: 0, orders: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    if (user.accountStatus === 'suspended') router.replace('/account-suspended');
    else if (user.role !== 'admin') router.replace('/');
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let alive = true;
    Promise.all([
      supabase.from('stores').select('*', { count: 'exact', head: true }),
      supabase.from('merchant_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('dasher_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('orders').select('*', { count: 'exact', head: true }),
    ]).then(([stores, merchants, dashers, orders]) => {
      if (!alive) return;
      setCounts({
        stores: stores.count || 0,
        merchants: merchants.count || 0,
        dashers: dashers.count || 0,
        orders: orders.count || 0,
      });
      setLoading(false);
    });
    return () => { alive = false; };
  }, [user?.role]);

  if (user?.role !== 'admin') {
    return <View style={styles.root}><Header /><View style={styles.denied}><Icon name="shield" size={44} color={C.red} /><Text style={styles.deniedTitle}>Admin access required</Text></View></View>;
  }

  const cards = [
    { label: 'Stores', value: counts.stores, icon: 'bag' },
    { label: 'Merchants', value: counts.merchants, icon: 'user' },
    { label: 'Dashers', value: counts.dashers, icon: 'scooter' },
    { label: 'Orders', value: counts.orders, icon: 'clock' },
  ];

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 92 }}>
        <Text style={styles.kicker}>ADMIN CONTROL CENTER</Text>
        <Text style={styles.title}>SomaliDash operations</Text>
        <Text style={styles.sub}>Manage stores, delivery partners, and platform activity.</Text>
        <View style={styles.grid}>
          {cards.map((card) => (
            <View key={card.label} style={styles.card}>
              <View style={styles.cardIcon}><Icon name={card.icon} size={22} color={C.red} /></View>
              <Text style={styles.cardValue}>{loading ? '—' : card.value}</Text>
              <Text style={styles.cardLabel}>{card.label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  denied: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  deniedTitle: { color: C.ink, fontSize: 21, fontWeight: '900' },
  kicker: { color: C.red, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: C.ink, fontSize: 29, fontWeight: '900', marginTop: 5 },
  sub: { color: C.muted, fontSize: 14, lineHeight: 21, marginTop: 6, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '48%', minWidth: 150, flexGrow: 1, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16 },
  cardIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  cardValue: { color: C.ink, fontSize: 28, fontWeight: '900' },
  cardLabel: { color: C.muted, fontSize: 13, fontWeight: '700', marginTop: 2 },
});
