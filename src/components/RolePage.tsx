import React, { type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme';
import { Icon } from './Icon';

const iconFor = (value: string) => {
  const key = value.toLowerCase();
  if (key.includes('customer') || key.includes('profile') || key.includes('account')) return 'user';
  if (key.includes('dasher') || key.includes('delivery') || key.includes('vehicle')) return 'scooter';
  if (key.includes('order') || key.includes('store') || key.includes('merchant')) return 'bag';
  if (key.includes('report') || key.includes('sales') || key.includes('settle') || key.includes('earning')) return 'card';
  if (key.includes('audit') || key.includes('security') || key.includes('permission')) return 'shield';
  if (key.includes('setting') || key.includes('system') || key.includes('operational')) return 'work';
  if (key.includes('application') || key.includes('review') || key.includes('pending')) return 'clock';
  if (key.includes('search')) return 'search';
  return 'info';
};

const descriptionFor = (value: string) => {
  const key = value.toLowerCase();
  if (key.includes('search')) return 'Find records quickly and narrow the workspace to the information you need.';
  if (key.includes('history')) return 'Review previous activity while keeping important platform records intact.';
  if (key.includes('suspend') || key.includes('reactivat')) return 'Manage account access and operational status.';
  if (key.includes('application') || key.includes('review')) return 'Review submitted information and track decisions.';
  if (key.includes('payout') || key.includes('settle')) return 'Review payout status and settlement activity.';
  if (key.includes('delivery') || key.includes('activity')) return 'Monitor delivery progress and partner activity.';
  if (key.includes('permission') || key.includes('security')) return 'Review access controls and platform safeguards.';
  return 'A focused workspace for reviewing and managing this part of SomaliDash.';
};

export function RolePage({ title, subtitle, sections, onSignOut, footer }: { title: string; subtitle: string; sections: string[]; onSignOut?: () => void; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const lowerTitle = title.toLowerCase();
  const isDasher = lowerTitle.includes('deliver') || lowerTitle.includes('earning') || lowerTitle.includes('dasher') || lowerTitle.includes('profile');
  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 104 }]}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>{isDasher ? 'SOMALIDASH  /  DASHER' : 'SOMALIDASH  /  OPERATIONS'}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroMark}><Icon name={isDasher ? 'scooter' : 'shield'} size={19} color="#FFFFFF" /></View>
            <Text style={styles.heroEyebrow}>WORKSPACE</Text>
            <View style={styles.heroStatus}><View style={styles.statusDot} /><Text style={styles.heroStatusText}>{isDasher ? 'DASHER WORKSPACE' : 'ADMIN CENTER'}</Text></View>
          </View>
          <Text style={styles.heroTitle}>{title}</Text>
          <Text style={styles.heroCopy}>{isDasher ? 'Your delivery tools and account information, organized in one place.' : 'A clear view of the records and workflows that support your marketplace.'}</Text>
          <View style={styles.heroRule} />
          <View style={styles.heroFoot}>
            <Text style={styles.heroFootText}>{sections.length} workspace areas</Text>
            <Text style={styles.heroFootText}>SomaliDash</Text>
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Workspace areas</Text>
            <Text style={styles.sectionSubtitle}>Your tools and information at a glance.</Text>
          </View>
          <View style={styles.countPill}><Text style={styles.countText}>{sections.length}</Text></View>
        </View>

        <View style={styles.grid}>
          {sections.map((section, index) => (
            <View key={section} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.cardIcon}><Icon name={iconFor(section)} size={21} color={C.red} /></View>
                <Text style={styles.cardIndex}>{String(index + 1).padStart(2, '0')}</Text>
              </View>
              <Text style={styles.cardTitle}>{section}</Text>
              <Text style={styles.cardDescription}>{descriptionFor(section)}</Text>
              <View style={styles.cardFooter}>
                <Text style={styles.cardFooterText}>WORKSPACE AREA</Text>
                <Icon name="arrow-right" size={16} color={C.red} />
              </View>
            </View>
          ))}
        </View>

        <View style={styles.note}>
          <View style={styles.noteIcon}><Icon name="info" size={17} color="#6C7480" /></View>
          <Text style={styles.noteText}>This page shows the available workspace areas. Live records and actions appear only where the corresponding backend workflow is connected.</Text>
        </View>
        {footer}
        {onSignOut ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Log out" onPress={onSignOut} style={styles.signOutButton}>
            <Icon name="arrow-left" size={18} color="#C43B35" />
            <Text style={styles.signOutText}>Log Out</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { padding: 18, paddingTop: 22 },
  heading: { marginBottom: 18 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.4, marginBottom: 8 },
  title: { color: '#191C22', fontSize: 28, lineHeight: 34, fontWeight: '900' },
  subtitle: { color: '#78818D', fontSize: 13, lineHeight: 20, marginTop: 6, maxWidth: 520 },
  hero: { backgroundColor: '#20232B', borderRadius: 22, padding: 18, marginBottom: 24, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  heroMark: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  heroEyebrow: { color: 'rgba(255,255,255,0.72)', fontSize: 9, fontWeight: '900', letterSpacing: 1, flex: 1 },
  heroStatus: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#65D59A' },
  heroStatusText: { color: '#FFFFFF', fontSize: 8, fontWeight: '900', letterSpacing: 0.6 },
  heroTitle: { color: '#FFFFFF', fontSize: 22, lineHeight: 28, fontWeight: '900', marginTop: 18 },
  heroCopy: { color: 'rgba(255,255,255,0.67)', fontSize: 12, lineHeight: 18, marginTop: 6, maxWidth: 300 },
  heroRule: { height: 1, backgroundColor: 'rgba(255,255,255,0.13)', marginTop: 18, marginBottom: 11 },
  heroFoot: { flexDirection: 'row', justifyContent: 'space-between' },
  heroFootText: { color: 'rgba(255,255,255,0.55)', fontSize: 9, fontWeight: '700' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { color: '#20232B', fontSize: 17, fontWeight: '900' },
  sectionSubtitle: { color: '#858D98', fontSize: 11, marginTop: 3 },
  countPill: { minWidth: 30, height: 30, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EBEF', alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#333943', fontSize: 11, fontWeight: '900' },
  grid: { gap: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E9ECF0', padding: 15 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  cardIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
  cardIndex: { color: '#B3BAC3', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  cardTitle: { color: '#22262D', fontSize: 14, fontWeight: '900' },
  cardDescription: { color: '#828B97', fontSize: 11, lineHeight: 17, marginTop: 5 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F0F1F3', marginTop: 13, paddingTop: 10 },
  cardFooterText: { color: '#A1A8B1', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: '#EEF0F3', borderRadius: 14, padding: 12, marginTop: 18 },
  noteIcon: { width: 25, height: 25, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  noteText: { color: '#68717D', fontSize: 10, lineHeight: 15, flex: 1 },
  signOutButton: { minHeight: 52, marginTop: 18, borderRadius: 14, borderWidth: 1, borderColor: '#F0C9C6', backgroundColor: '#FFF7F6', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  signOutText: { color: '#C43B35', fontSize: 14, fontWeight: '800' },
});