import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { supabase } from '../../lib/supabase';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';

export default function DasherDashboard() {
  const { user, toast } = useApp();
  const [isOnline, setIsOnline] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [activeDelivery, setActiveDelivery] = useState<any>(null);
  const realtimeGeneration = useRef(0);

  const loadDashboard = useCallback(async () => {
    if (!user?.id) return;
    const { data: profile, error: profileError } = await supabase.from('dasher_profiles').select('id,is_online').eq('user_id', user.id).maybeSingle();
    if (profileError || !profile) {
      setAvailabilityLoading(false);
      toast(profileError?.message || 'Your dasher profile could not be loaded.', 'error');
      return;
    }
    setIsOnline(Boolean(profile.is_online));
    const { data: deliveries, error: deliveryError } = await supabase.from('deliveries')
      .select('id,status,orders(order_number,delivery_address)')
      .eq('dasher_id', profile.id)
      .in('status', ['accepted', 'traveling_to_pickup', 'arrived_at_pickup', 'picked_up', 'traveling_to_customer'])
      .order('created_at', { ascending: false }).limit(1);
    if (!deliveryError) setActiveDelivery((deliveries?.[0] as any) || null);
    setAvailabilityLoading(false);
  }, [user?.id, toast]);

  useEffect(() => {
    void loadDashboard();
    if (!user?.id) return;
    // Avoid reusing a Realtime topic while an earlier effect is still removing it.
    const channel = supabase.channel('dasher-dashboard-' + user.id + '-' + (++realtimeGeneration.current))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dasher_profiles', filter: 'user_id=eq.' + user.id }, () => { void loadDashboard(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => { void loadDashboard(); })
      .subscribe();
    const refresh = setInterval(() => { void loadDashboard(); }, 20000);
    return () => { clearInterval(refresh); void supabase.removeChannel(channel); };
  }, [loadDashboard, user?.id]);

  const changeAvailability = async (nextOnline: boolean) => {
    if (availabilitySaving || availabilityLoading) return;
    setAvailabilitySaving(true);
    const { data, error } = await supabase.rpc('set_dasher_availability', { requested_online: nextOnline });
    if (error) {
      toast(error.message || 'Could not update your availability.', 'error');
      await loadDashboard();
    } else {
      setIsOnline(Boolean(data));
      toast(nextOnline ? 'You are now online and can receive delivery requests.' : 'You are now offline.');
    }
    setAvailabilitySaving(false);
  };

  if (user?.role && user.role !== 'dasher') return null;
  return (
    <View style={styles.root}>
      <Header />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.welcomeRow}>
          <View style={styles.welcomeCopy}>
            <Text style={styles.eyebrow}>DASHER WORKSPACE</Text>
            <Text style={styles.title}>Hi, {user?.name?.split(' ')[0] || 'Dasher'}</Text>
            <Text style={styles.subtitle}>Manage your availability and current deliveries.</Text>
          </View>
          <View style={styles.avatar}><Icon name="scooter" size={25} color={C.red} /></View>
        </View>
        <View style={[styles.availabilityCard, isOnline && styles.availabilityOnline]}>
          <View style={styles.availabilityTop}>
            <View style={styles.availabilityIcon}><Icon name="bolt" size={22} color="#FFFFFF" /></View>
            <View style={styles.availabilityCopy}>
              <Text style={styles.availabilityTitle}>{availabilityLoading ? 'Checking availability…' : isOnline ? 'You are online' : 'You are offline'}</Text>
              <Text style={styles.availabilityHint}>{isOnline ? 'You can receive new delivery requests.' : 'Go online when you are ready to accept deliveries.'}</Text>
            </View>
            <Switch value={isOnline} onValueChange={changeAvailability} disabled={availabilityLoading || availabilitySaving} trackColor={{ false: 'rgba(255,255,255,0.25)', true: '#9DE0B9' }} thumbColor="#FFFFFF" />
          </View>
          <View style={styles.availabilityDivider} />
          <View style={styles.availabilityBottom}>
            <View style={[styles.statusDot, isOnline && { backgroundColor: '#66D49A' }]} />
            <Text style={styles.availabilityFoot}>{availabilitySaving ? 'Saving status…' : availabilityLoading ? 'Syncing with your account…' : isOnline ? 'Availability saved to your account' : 'You will not receive new offers while offline'}</Text>
            <Text style={styles.availabilityFootRight}>LIVE</Text>
          </View>
        </View>
        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>Your day</Text><Text style={styles.sectionHint}>Your delivery activity at a glance</Text></View>
        </View>
        <Pressable style={styles.activityCard} onPress={() => router.push('/(dasher)/deliveries')}>
          <View style={styles.activityIcon}><Icon name="bag" size={22} color="#376BC6" /></View>
          <View style={styles.activityCopy}>
            <Text style={styles.activityTitle}>{activeDelivery ? 'You have an active delivery' : 'No active deliveries'}</Text>
            <Text style={styles.activityText}>{activeDelivery ? (activeDelivery.orders?.order_number ? 'Order ' + activeDelivery.orders.order_number + ' · ' : '') + (activeDelivery.orders?.delivery_address || 'View your delivery progress.') : 'New requests will appear in Deliveries when you are online.'}</Text>
          </View>
          <Icon name="chevron-right" size={18} color="#A0A7B1" />
        </Pressable>
        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>Quick access</Text><Text style={styles.sectionHint}>The tools you’ll use most</Text></View>
        </View>
        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => router.push('/(dasher)/deliveries')}>
            <View style={[styles.quickIcon, { backgroundColor: '#EAF1FF' }]}><Icon name="bag" size={22} color="#3567C8" /></View>
            <Text style={styles.quickTitle}>Deliveries</Text><Text style={styles.quickText}>View new and active requests</Text>
            <View style={styles.quickArrow}><Icon name="arrow-right" size={15} color="#3567C8" /></View>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push('/(dasher)/earnings')}>
            <View style={[styles.quickIcon, { backgroundColor: '#E9F7EF' }]}><Icon name="card" size={22} color="#21865A" /></View>
            <Text style={styles.quickTitle}>Earnings</Text><Text style={styles.quickText}>Review your payouts</Text>
            <View style={styles.quickArrow}><Icon name="arrow-right" size={15} color="#21865A" /></View>
          </Pressable>
        </View>
        <View style={styles.tipCard}>
          <View style={styles.tipIcon}><Icon name="shield" size={20} color={C.red} /></View>
          <View style={styles.tipCopy}><Text style={styles.tipTitle}>A quick reminder</Text><Text style={styles.tipText}>Keep your contact details and vehicle information up to date in your profile.</Text></View>
          <Pressable onPress={() => router.push('/(dasher)/profile')}><Text style={styles.tipLink}>View profile</Text></Pressable>
        </View>
        <Text style={styles.footer}>SomaliDash Dasher · Deliver safely</Text>
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F7F9' },
  content: { padding: 18, paddingBottom: 112 },
  welcomeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  welcomeCopy: { flex: 1, paddingRight: 12 },
  eyebrow: { color: C.red, fontSize: 10, fontWeight: '900', letterSpacing: 1.3, marginBottom: 7 },
  title: { color: '#1D2026', fontSize: 27, fontWeight: '900' },
  subtitle: { color: '#818995', fontSize: 12, marginTop: 5 },
  avatar: { width: 49, height: 49, borderRadius: 17, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  availabilityCard: { backgroundColor: '#252832', borderRadius: 22, padding: 17, marginBottom: 24 },
  availabilityOnline: { backgroundColor: '#174B38' },
  availabilityTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  availabilityIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  availabilityCopy: { flex: 1 },
  availabilityTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  availabilityHint: { color: 'rgba(255,255,255,0.67)', fontSize: 10, lineHeight: 15, marginTop: 4 },
  availabilityDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 16, marginBottom: 12 },
  availabilityBottom: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#F0B64E' },
  availabilityFoot: { color: 'rgba(255,255,255,0.74)', fontSize: 10, flex: 1 },
  availabilityFootRight: { color: 'rgba(255,255,255,0.43)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  sectionHeader: { marginBottom: 11 },
  sectionTitle: { color: '#242730', fontSize: 18, fontWeight: '900' },
  sectionHint: { color: '#858D98', fontSize: 11, marginTop: 3 },
  activityCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9ECF0', borderRadius: 17, padding: 14, marginBottom: 23 },
  activityIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#EAF1FF', alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1 },
  activityTitle: { color: '#242730', fontSize: 13, fontWeight: '900' },
  activityText: { color: '#858D98', fontSize: 10, lineHeight: 15, marginTop: 4 },
  quickGrid: { flexDirection: 'row', gap: 10, marginBottom: 19 },
  quickCard: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9ECF0', borderRadius: 18, padding: 14, minHeight: 148 },
  quickIcon: { width: 41, height: 41, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  quickTitle: { color: '#242730', fontSize: 14, fontWeight: '900' },
  quickText: { color: '#858D98', fontSize: 10, marginTop: 4 },
  quickArrow: { position: 'absolute', right: 13, bottom: 13, width: 28, height: 28, borderRadius: 10, backgroundColor: '#F3F5F8', alignItems: 'center', justifyContent: 'center' },
  tipCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF7F4', borderWidth: 1, borderColor: '#F5DED7', borderRadius: 17, padding: 13 },
  tipIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  tipCopy: { flex: 1 },
  tipTitle: { color: '#5B332B', fontSize: 11, fontWeight: '900' },
  tipText: { color: '#8A6A63', fontSize: 9, lineHeight: 14, marginTop: 3 },
  tipLink: { color: C.red, fontSize: 10, fontWeight: '900' },
  footer: { color: '#A0A6AF', fontSize: 9, textAlign: 'center', marginTop: 20 },
});
