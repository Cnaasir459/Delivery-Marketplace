import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { supabase } from '../lib/supabase';
import { C } from '../theme';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';

export default function ApplicationStatusScreen() {
  const { user } = useApp();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<string>('pending');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!user?.id || !['merchant', 'dasher'].includes(user.role)) return;
    const table = user.role === 'merchant' ? 'merchant_applications' : 'dasher_applications';
    supabase.from(table).select('application_status,rejection_reason').eq('user_id', user.id).maybeSingle().then(({ data }) => {
      setStatus(data?.application_status || 'pending');
      setReason(data?.rejection_reason || '');
    });
  }, [user]);

  useEffect(() => {
    if (user?.role === 'merchant' && status === 'approved') router.replace('/merchant');
    if (user?.role === 'dasher' && status === 'approved') router.replace('/dasher');
  }, [status, user?.role]);

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 92 }]}>
        <View style={styles.card}>
          <View style={styles.icon}><Icon name="shield" size={34} color={C.red} /></View>
          <Text style={styles.kicker}>APPLICATION STATUS</Text>
          <Text style={styles.title}>{status.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</Text>
          <Text style={styles.sub}>
            {status === 'approved'
              ? 'Your application is approved.'
              : status === 'rejected'
                ? reason || 'Your application was not approved.'
                : 'Your application is being reviewed. Operational access remains disabled until approval.'}
          </Text>
          <Pressable onPress={() => router.replace('/')} accessibilityRole="button" style={styles.button}>
            <Text style={styles.buttonText}>Back to SomaliDash</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { backgroundColor: C.white, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: C.line, alignItems: 'center' },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  kicker: { color: C.red, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: C.ink, fontSize: 26, fontWeight: '900', marginTop: 5, textAlign: 'center' },
  sub: { color: C.muted, fontSize: 14, lineHeight: 21, marginTop: 8, textAlign: 'center' },
  button: { backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, marginTop: 18 },
  buttonText: { color: C.white, fontSize: 13.5, fontWeight: '900' },
});
