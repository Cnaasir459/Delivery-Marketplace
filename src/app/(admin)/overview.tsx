/**
 * ADMIN DASHBOARD OVERVIEW
 * 
 * Main admin platform overview showing:
 * - Platform statistics
 * - All users (customers, merchants, dashers)
 * - Orders and deliveries status
 * - Financial reports
 */
import React from 'react';
import { View, StyleSheet, Text, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';

export default function AdminOverview() {
  const { user } = useApp();
  
  // Guard: Redirect non-admins
  if (user?.role && user.role !== 'admin') {
    // The role check in _layout.tsx handles this redirect
    return null;
  }

  const stats = {
    totalUsers: 15420,
    activeMerchants: 842,
    activeDashers: 1234,
    totalOrders: 45231,
    totalRevenue: 1245632.50,
  };

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView style={styles.scroll}>
        {/* Platform Stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Platform Statistics</Text>
          <View style={styles.statsGrid}>
            <StatCard title="Total Users" value={stats.totalUsers.toLocaleString()} icon="users" />
            <StatCard title="Active Merchants" value={stats.activeMerchants.toLocaleString()} icon="store" />
            <StatCard title="Active Dashers" value={stats.activeDashers.toLocaleString()} icon="scooter" />
            <StatCard title="Total Orders" value={stats.totalOrders.toLocaleString()} icon="bag" />
            <StatCard title="Total Revenue" value={`$${stats.totalRevenue.toLocaleString()}`} icon="dollar" detailed />
          </View>
        </View>

        {/* User Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>User Management</Text>
          <View style={styles.quickGrid}>
            <Pressable style={styles.quickCard}>
              <Icon name="user-minus" size={24} color={C.white} />
              <Text style={styles.quickLabel}>Customers</Text>
              <Text style={styles.quickCount}>{stats.totalUsers}</Text>
            </Pressable>
            <Pressable style={styles.quickCard}>
              <Icon name="store" size={24} color={C.white} />
              <Text style={styles.quickLabel}>Merchants</Text>
              <Text style={styles.quickCount}>{stats.activeMerchants}</Text>
            </Pressable>
            <Pressable style={styles.quickCard}>
              <Icon name="scooter" size={24} color={C.white} />
              <Text style={styles.quickLabel}>Dashers</Text>
              <Text style={styles.quickCount}>{stats.activeDashers}</Text>
            </Pressable>
          </View>
        </View>

        {/* Applications */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Applications</Text>
          <View style={styles.card}>
            <Pressable style={styles.applicationItem} onPress={() => router.push('/(admin)/dasher-applications')}>
              <View style={styles.appHeader}>
                <Text style={styles.appTitle}>Merchant Applications</Text>
                <Text style={styles.appCount}>12 pending</Text>
              </View>
            </Pressable>
            <Pressable style={styles.applicationItem}>
              <Pressable style={styles.applicationItem}>
                <View style={styles.appHeader}>
                  <Text style={styles.appTitle}>Dasher Applications</Text>
                  <Text style={styles.appCount}>8 pending</Text>
                </View>
              </Pressable>
            </Pressable>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <Text style={styles.placeholder}>Activity log would appear here</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({ title, value, icon, detailed }: { title: string; value: string; icon: string; detailed?: boolean }) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statHeader}>
        <Icon name={icon as any} size={20} color={C.muted} />
        <Text style={styles.statTitle}>{title}</Text>
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1, padding: 16 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: C.ink, marginBottom: 12 },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  statCard: {
    backgroundColor: C.bgSofter,
    borderRadius: 20,
    padding: 16,
    flexGrow: 1,
    minWidth: 120,
  },
  statHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  statTitle: { fontSize: 12, color: C.muted, fontWeight: '700' },
  statValue: { fontSize: 18, fontWeight: '800', color: C.ink },
  quickGrid: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  quickCard: {
    backgroundColor: C.indigo,
    borderRadius: 16,
    padding: 16,
    flexGrow: 1,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { color: C.white, fontSize: 13, fontWeight: '800', marginTop: 8 },
  quickCount: { color: C.white, fontSize: 18, fontWeight: '900', marginTop: 4 },
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: C.line,
  },
  applicationItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  appHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  appTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  appCount: { fontSize: 14, color: C.muted, fontWeight: '600' },
  placeholder: { fontSize: 14, color: C.muted, textAlign: 'center', padding: 20 },
});