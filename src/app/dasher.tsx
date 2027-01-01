import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { supabase } from '../lib/supabase';
import { C } from '../theme';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';

export default function DasherScreen() {
  const { user } = useApp();
  const insets = useSafeAreaInsets();
  const [online, setOnline] = useState(false);
  const [deliveries, setDeliveries] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    if (user.accountStatus === 'suspended') router.replace('/account-suspended');
    else if (user.role !== 'dasher') router.replace('/');
    else if (user.applicationStatus !== 'approved') router.replace('/application-status');
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'dasher') return;
    supabase.from('deliveries').select('id,status,dropoff_address').eq('status', 'offered').then(({ data }) => setDeliveries(data || []));
  }, [user?.role]);

  if (user?.role !== 'dasher') {
    return <View style={styles.root}><Header /><View style={styles.denied}><Icon name="scooter" size={44} color={C.red} /><Text style={styles.deniedTitle}>Dasher access required</Text></View></View>;
  }

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 92 }}>
        <Text style={styles.kicker}>DASHER WORKSPACE</Text>
        <Text style={styles.title}>{online ? 'You are online' : 'You are offline'}</Text>
        <Text style={styles.sub}>Accept nearby deliveries and keep customers updated.</Text>
        <Pressable onPress={() => setOnline((value) => !value)} accessibilityRole="button" style={[styles.onlineButton, online && styles.onlineButtonActive]}>
          <View style={[styles.statusDot, online && styles.statusDotActive]} />
          <Text style={[styles.onlineText, online && styles.onlineTextActive]}>{online ? 'Go offline' : 'Go online'}</Text>
        </Pressable>
        <Text style={styles.sectionTitle}>Available deliveries</Text>
        {deliveries.length ? deliveries.map((delivery) => (
          <View key={delivery.id} style={styles.deliveryCard}>
            <Icon name="pin" size={22} color={C.red} />
            <View style={{ flex: 1 }}>
              <Text style={styles.deliveryTitle}>Delivery #{delivery.id.slice(0, 8)}</Text>
              <Text style={styles.deliveryAddress}>{delivery.dropoff_address || 'Address pending'}</Text>
            </View>
          </View>
        )) : (
          <View style={styles.empty}><Text style={styles.emptyText}>No deliveries available right now.</Text></View>
        )}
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
  onlineButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.line, borderRadius: 999, paddingVertical: 14, marginBottom: 24 },
  onlineButtonActive: { backgroundColor: C.ink, borderColor: C.ink },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.muted2 },
  statusDotActive: { backgroundColor: '#39D98A' },
  onlineText: { color: C.ink, fontSize: 15, fontWeight: '900' },
  onlineTextActive: { color: C.white },
  sectionTitle: { color: C.ink, fontSize: 18, fontWeight: '900', marginBottom: 12 },
  deliveryCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 14, marginBottom: 10 },
  deliveryTitle: { color: C.ink, fontSize: 14.5, fontWeight: '900' },
  deliveryAddress: { color: C.muted, fontSize: 12.5, marginTop: 3 },
  empty: { backgroundColor: C.white, borderRadius: 18, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: C.line },
  emptyText: { color: C.muted, fontSize: 13.5 },
});
