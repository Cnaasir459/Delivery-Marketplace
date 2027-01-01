/**
 * MERCHANT DASHBOARD
 * 
 * Main merchant management screen showing:
 * - Order overview
 * - Revenue stats
 * - Quick links to order management
 * - Restaurant status
 */
import React from 'react';
import { View, StyleSheet, Text, ScrollView, Pressable } from 'react-native';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { Icon } from '../../components/Icon';

export default function MerchantDashboard() {
  const { user } = useApp();
  
  // Guard: Redirect non-merchants
  if (user?.role && user.role !== 'merchant') {
    // The role check in _layout.tsx handles this redirect
    return null;
  }

  const todayOrders = 12;
  const todayRevenue = 342.50;
  const pendingOrders = 3;

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView style={styles.scroll}>
        {/* Overview Cards */}
        <View style={styles.grid}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Today's Orders</Text>
              <Icon name="revenue" size={24} color={C.red} />
            </View>
            <Text style={styles.cardValue}>{todayOrders}</Text>
            <Text style={styles.cardSub}>Orders placed today</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Revenue</Text>
              <Icon name="dollar" size={24} color={C.green} />
            </View>
            <Text style={styles.cardValue}>${todayRevenue.toFixed(2)}</Text>
            <Text style={styles.cardSub}>Today's total revenue</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Pending Orders</Text>
              <Icon name="clock" size={24} color={C.yellow} />
            </View>
            <Text style={styles.cardValue}>{pendingOrders}</Text>
            <Text style={styles.cardSub}>Awaiting preparation</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionGrid}>
            <Pressable style={styles.actionCard}>
              <Icon name="clipboard" size={28} color={C.white} />
              <Text style={styles.actionLabel}>Orders</Text>
            </Pressable>
            <Pressable style={styles.actionCard}>
              <Icon name="menu" size={28} color={C.white} />
              <Text style={styles.actionLabel}>Menu</Text>
            </Pressable>
            <Pressable style={styles.actionCard}>
              <Icon name="analytics" size={28} color={C.white} />
              <Text style={styles.actionLabel}>Analytics</Text>
            </Pressable>
          </View>
        </View>

        {/* Recent Orders */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Orders</Text>
          <Text style={styles.placeholder}>Order list would appear here</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1, padding: 16 },
  grid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 16,
    flexGrow: 1,
    minWidth: 120,
    borderWidth: 1,
    borderColor: C.line,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: C.muted },
  cardValue: { fontSize: 28, fontWeight: '900', color: C.ink, marginBottom: 4 },
  cardSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: C.ink, marginBottom: 12 },
  actionGrid: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  actionCard: {
    backgroundColor: C.red,
    borderRadius: 16,
    padding: 16,
    flexGrow: 1,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    color: C.white,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 8,
  },
  placeholder: {
    fontSize: 14,
    color: C.muted,
    textAlign: 'center',
    padding: 20,
  },
});