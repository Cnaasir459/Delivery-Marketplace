import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { supabase } from '../lib/supabase';
import { C } from '../theme';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';

export default function MerchantScreen() {
  const { user } = useApp();
  const insets = useSafeAreaInsets();
  const [storeName, setStoreName] = useState('');

  useEffect(() => {
    if (!user) return;
    if (user.accountStatus === 'suspended') router.replace('/account-suspended');
    else if (user.role !== 'merchant') router.replace('/');
    else if (user.applicationStatus !== 'approved') router.replace('/application-status');
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'merchant') return;
    supabase.from('stores').select('name').eq('owner_id', user.id).limit(1).then(({ data }) => {
      setStoreName(data?.[0]?.name || 'Your store');
    });
  }, [user]);

  if (user?.role !== 'merchant') {
    return <View style={styles.root}><Header /><View style={styles.denied}><Icon name="bag" size={44} color={C.red} /><Text style={styles.deniedTitle}>Merchant access required</Text></View></View>;
  }

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 92 }}>
        <Text style={styles.kicker}>MERCHANT DASHBOARD</Text>
        <Text style={styles.title}>{storeName}</Text>
        <Text style={styles.sub}>Manage your menu, orders, and store availability.</Text>
        <View style={styles.actions}>
          {[
            { label: 'New orders', value: '0', icon: 'bag' },
            { label: 'Preparing', value: '0', icon: 'clock' },
            { label: 'Completed', value: '0', icon: 'check-circle' },
          ].map((item) => (
            <View key={item.label} style={styles.actionCard}>
              <Icon name={item.icon} size={22} color={C.red} />
              <Text style={styles.actionValue}>{item.value}</Text>
              <Text style={styles.actionLabel}>{item.label}</Text>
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
  actions: { flexDirection: 'row', gap: 10 },
  actionCard: { flex: 1, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 14 },
  actionValue: { color: C.ink, fontSize: 24, fontWeight: '900', marginTop: 10 },
  actionLabel: { color: C.muted, fontSize: 12, fontWeight: '700', marginTop: 2 },
});
