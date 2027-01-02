import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';

const cards = [
  { title: 'Dasher applications', subtitle: 'Review delivery partner applications and verification details.', icon: 'scooter', route: '/(admin)/dasher-applications', tone: '#EAF7EF' },
  { title: 'Merchant applications', subtitle: 'Review business applications before stores can operate.', icon: 'bag', route: '/(admin)/merchant-applications', tone: '#FFF0E8' },
  { title: 'Identity archive', subtitle: 'Search approved partner identity records retained after account deletion.', icon: 'shield-check', route: '/(admin)/identity-archive', tone: '#EAF0FF' },
];

export default function AdminApplications() {
  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>PARTNER MANAGEMENT</Text>
        <Text style={styles.title}>Applications</Text>
        <Text style={styles.subtitle}>Review new partners and keep approval decisions moving.</Text>
        <View style={styles.hero}>
          <View style={styles.heroIcon}><Icon name="clock" size={21} color="#FFFFFF" /></View>
          <Text style={styles.heroTitle}>Review queue</Text>
          <Text style={styles.heroText}>Choose the application type you want to review.</Text>
        </View>
        {cards.map((item) => (
          <Pressable key={item.title} style={styles.card} onPress={() => router.push(item.route as never)}>
            <View style={[styles.cardIcon, { backgroundColor: item.tone }]}><Icon name={item.icon} size={24} color={C.ink} /></View>
            <View style={styles.copy}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardText}>{item.subtitle}</Text>
            </View>
            <View style={styles.arrow}><Icon name="arrow-right" size={17} color={C.red} /></View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { padding: 18, paddingBottom: 112 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.3, marginBottom: 7 },
  title: { fontSize: 28, fontWeight: '900', color: '#1D2026' },
  subtitle: { color: '#7E8793', marginTop: 6, marginBottom: 19, fontSize: 12, lineHeight: 18 },
  hero: { backgroundColor: '#20232B', borderRadius: 20, padding: 17, marginBottom: 16 },
  heroIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', marginTop: 14 },
  heroText: { color: 'rgba(255,255,255,0.68)', fontSize: 11, lineHeight: 17, marginTop: 5 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E9ECF0', borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 12 },
  cardIcon: { width: 47, height: 47, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  cardTitle: { color: '#22252B', fontSize: 13, fontWeight: '900' },
  cardText: { color: '#828B96', marginTop: 4, fontSize: 10, lineHeight: 15 },
  arrow: { width: 32, height: 32, borderRadius: 11, backgroundColor: '#FFF0EC', alignItems: 'center', justifyContent: 'center' },
});