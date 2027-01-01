import React from 'react';
import { ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';

const stats = [
  { title: 'Total users', value: '—', icon: 'user', tone: 'blue' as const },
  { title: 'Active merchants', value: '—', icon: 'bag', tone: 'orange' as const },
  { title: 'Active dashers', value: '—', icon: 'scooter', tone: 'green' as const },
  { title: 'Total orders', value: '—', icon: 'bag-fill', tone: 'purple' as const },
];

export default function AdminOverview() {
  const { user } = useApp();
  if (user?.role && user.role !== 'admin') return null;

  const shortcuts = [
    { title: 'Customers', detail: 'Manage customer accounts', icon: 'user', route: '/(admin)/customers', tone: '#EAF1FF' },
    { title: 'Merchants', detail: 'Manage partner stores', icon: 'bag', route: '/(admin)/merchants', tone: '#FFF0E8' },
    { title: 'Dashers', detail: 'Manage delivery partners', icon: 'scooter', route: '/(admin)/dashers', tone: '#E9F7EF' },
    { title: 'Orders', detail: 'Monitor all orders', icon: 'bag-fill', route: '/(admin)/orders', tone: '#F1ECFF' },
  ];

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.headingRow}>
          <View style={styles.headingCopy}>
            <Text style={styles.eyebrow}>SOMALIDASH CONTROL CENTER</Text>
            <Text style={styles.title}>Good day, {user?.name?.split(' ')[0] || 'Admin'}</Text>
            <Text style={styles.subtitle}>Here’s what’s happening across your marketplace.</Text>
          </View>
          <View style={styles.adminAvatar}><Icon name="shield" size={22} color={C.red} /></View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.liveText}>ADMIN OVERVIEW</Text></View>
            <Icon name="arrow-right" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.heroTitle}>Your marketplace, at a glance.</Text>
          <Text style={styles.heroCopy}>Manage people, partners and orders from one place.</Text>
          <Pressable style={styles.heroButton} onPress={() => router.push('/(admin)/dasher-applications')}>
            <Text style={styles.heroButtonText}>Review dasher applications</Text>
            <Icon name="arrow-right" size={16} color={C.red} />
          </Pressable>
          <View style={styles.heroArt}><Icon name="scooter" size={76} color="rgba(255,255,255,0.14)" /></View>
        </View>

        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>Platform snapshot</Text><Text style={styles.sectionHint}>Live totals will appear when reporting is connected</Text></View>
          <View style={styles.periodPill}><Text style={styles.periodText}>LIVE DATA</Text></View>
        </View>
        <View style={styles.statsGrid}>
          {stats.map((item) => (
            <View key={item.title} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: item.tone === 'blue' ? '#EAF1FF' : item.tone === 'orange' ? '#FFF0E8' : item.tone === 'green' ? '#E9F7EF' : '#F1ECFF' }]}>
                <Icon name={item.icon} size={20} color={item.tone === 'blue' ? '#3567C8' : item.tone === 'orange' ? '#D96B28' : item.tone === 'green' ? '#21865A' : '#7653C8'} />
              </View>
              <Text style={styles.statValue}>{item.value}</Text>
              <Text style={styles.statLabel}>{item.title}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>Manage your platform</Text><Text style={styles.sectionHint}>Jump straight to a workspace</Text></View>
        </View>
        <View style={styles.shortcutGrid}>
          {shortcuts.map((item) => (
            <Pressable key={item.title} style={styles.shortcut} onPress={() => router.push(item.route as never)}>
              <View style={[styles.shortcutIcon, { backgroundColor: item.tone }]}><Icon name={item.icon} size={22} color={C.ink} /></View>
              <View style={styles.shortcutCopy}><Text style={styles.shortcutTitle}>{item.title}</Text><Text style={styles.shortcutDetail}>{item.detail}</Text></View>
              <Icon name="chevron-right" size={18} color={C.muted2} />
            </Pressable>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>Application review</Text><Text style={styles.sectionHint}>Keep new partners moving</Text></View>
        </View>
        <Pressable style={styles.reviewCard} onPress={() => router.push('/(admin)/dasher-applications')}>
          <View style={styles.reviewIcon}><Icon name="clock" size={22} color={C.red} /></View>
          <View style={styles.reviewCopy}><Text style={styles.reviewTitle}>Dasher applications</Text><Text style={styles.reviewSubtitle}>Review applicant details and make an approval decision.</Text></View>
          <View style={styles.reviewArrow}><Icon name="arrow-right" size={18} color={C.white} /></View>
        </Pressable>
        <Text style={styles.footer}>SomaliDash Admin · Secure platform management</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F7F9' },
  content: { padding: 18, paddingBottom: 112 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  headingCopy: { flex: 1, paddingRight: 12 },
  eyebrow: { color: C.red, fontSize: 10, fontWeight: '900', letterSpacing: 1.4, marginBottom: 7 },
  title: { color: '#17191D', fontSize: 27, lineHeight: 33, fontWeight: '900' },
  subtitle: { color: '#777F8C', fontSize: 13, lineHeight: 19, marginTop: 5 },
  adminAvatar: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  hero: { backgroundColor: '#20232B', borderRadius: 24, padding: 20, overflow: 'hidden', marginBottom: 25 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 7 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#66D69A' },
  liveText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 23, lineHeight: 29, fontWeight: '900', maxWidth: 250, marginTop: 19 },
  heroCopy: { color: 'rgba(255,255,255,0.68)', fontSize: 13, lineHeight: 19, maxWidth: 250, marginTop: 7 },
  heroButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 9, backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, marginTop: 18 },
  heroButtonText: { color: C.red, fontWeight: '900', fontSize: 12 },
  heroArt: { position: 'absolute', right: 10, bottom: 6, transform: [{ rotate: '-16deg' }] },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 3 },
  sectionTitle: { color: '#20232B', fontSize: 18, fontWeight: '900' },
  sectionHint: { color: '#858C98', fontSize: 12, marginTop: 3 },
  periodPill: { backgroundColor: '#ECEFF3', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  periodText: { color: '#626B78', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  statCard: { width: '48%', flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#ECEEF2', padding: 14 },
  statIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  statValue: { color: '#17191D', fontSize: 22, fontWeight: '900' },
  statLabel: { color: '#777F8C', fontSize: 11, fontWeight: '700', marginTop: 4 },
  shortcutGrid: { gap: 9, marginBottom: 23 },
  shortcut: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#ECEEF2', padding: 13, gap: 12 },
  shortcutIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  shortcutCopy: { flex: 1 },
  shortcutTitle: { color: '#22252B', fontSize: 14, fontWeight: '900' },
  shortcutDetail: { color: '#828995', fontSize: 11, marginTop: 3 },
  reviewCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#F1D4CC', padding: 14 },
  reviewIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  reviewCopy: { flex: 1 },
  reviewTitle: { color: '#22252B', fontSize: 14, fontWeight: '900' },
  reviewSubtitle: { color: '#828995', fontSize: 11, lineHeight: 16, marginTop: 4 },
  reviewArrow: { width: 34, height: 34, borderRadius: 12, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  footer: { textAlign: 'center', color: '#A0A6AF', fontSize: 10, marginTop: 22 },
});
