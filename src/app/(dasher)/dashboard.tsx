import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';

export default function DasherDashboard() {
  const { user } = useApp();
  const [isOnline, setIsOnline] = React.useState(false);
  if (user?.role && user.role !== 'dasher') return null;

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.welcomeRow}>
          <View style={styles.welcomeCopy}>
            <Text style={styles.eyebrow}>DASHER WORKSPACE</Text>
            <Text style={styles.title}>Hi, {user?.name?.split(' ')[0] || 'Dasher'}</Text>
            <Text style={styles.subtitle}>Ready to make your next delivery?</Text>
          </View>
          <View style={styles.avatar}><Icon name="scooter" size={25} color={C.red} /></View>
        </View>

        <View style={[styles.availabilityCard, isOnline && styles.availabilityOnline]}>
          <View style={styles.availabilityTop}>
            <View style={styles.availabilityIcon}><Icon name="bolt" size={22} color="#FFFFFF" /></View>
            <View style={styles.availabilityCopy}>
              <Text style={styles.availabilityTitle}>{isOnline ? 'You’re online' : 'You’re offline'}</Text>
              <Text style={styles.availabilityHint}>{isOnline ? 'You can be shown as available in the app.' : 'Turn on availability when you’re ready to work.'}</Text>
            </View>
            <Switch value={isOnline} onValueChange={setIsOnline} trackColor={{ false: 'rgba(255,255,255,0.25)', true: '#9DE0B9' }} thumbColor="#FFFFFF" />
          </View>
          <View style={styles.availabilityDivider} />
          <View style={styles.availabilityBottom}>
            <View style={styles.statusDot} />
            <Text style={styles.availabilityFoot}>{isOnline ? 'Availability switched on' : 'Not receiving delivery requests'}</Text>
            <Text style={styles.availabilityFootRight}>STATUS</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>Your day</Text><Text style={styles.sectionHint}>Your delivery activity at a glance</Text></View>
        </View>
        <View style={styles.activityCard}>
          <View style={styles.activityIcon}><Icon name="bag" size={22} color="#376BC6" /></View>
          <View style={styles.activityCopy}>
            <Text style={styles.activityTitle}>No active deliveries</Text>
            <Text style={styles.activityText}>When a delivery is assigned, its progress will appear here.</Text>
          </View>
          <Icon name="chevron-right" size={18} color="#A0A7B1" />
        </View>

        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>Quick access</Text><Text style={styles.sectionHint}>The tools you’ll use most</Text></View>
        </View>
        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => router.push('/(dasher)/deliveries')}>
            <View style={[styles.quickIcon, { backgroundColor: '#EAF1FF' }]}><Icon name="bag" size={22} color="#3567C8" /></View>
            <Text style={styles.quickTitle}>Deliveries</Text>
            <Text style={styles.quickText}>View delivery activity</Text>
            <View style={styles.quickArrow}><Icon name="arrow-right" size={15} color="#3567C8" /></View>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push('/(dasher)/earnings')}>
            <View style={[styles.quickIcon, { backgroundColor: '#E9F7EF' }]}><Icon name="card" size={22} color="#21865A" /></View>
            <Text style={styles.quickTitle}>Earnings</Text>
            <Text style={styles.quickText}>Review your payouts</Text>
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
