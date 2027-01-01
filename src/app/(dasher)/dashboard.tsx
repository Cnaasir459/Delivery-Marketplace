/**
 * DASHER DASHBOARD
 * 
 * Main delivery courier screen showing:
 * - Online/offline status toggle
 * - Assigned deliveries
 * - Earnings summary
 * - Route to active delivery
 */
import React from 'react';
import { View, StyleSheet, Text, Switch, ScrollView } from 'react-native';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Header } from '../../components/Header';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';

export default function DasherDashboard() {
  const { user } = useApp();
  
  // Guard: Redirect non-dashers
  if (user?.role && user.role !== 'dasher') {
    // The role check in _layout.tsx handles this redirect
    return null;
  }

  const [isOnline, setIsOnline] = React.useState(false);

  return (
    <View style={styles.root}>
      <Header />
      <ScrollView style={styles.scroll}>
        <View style={styles.card}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Online Status</Text>
            <Switch
              value={isOnline}
              onValueChange={setIsOnline}
              trackColor={{ false: C.line, true: C.green }}
              thumbColor={isOnline ? C.red : C.muted}
            />
          </View>
          <Text style={styles.statusHelp}>
            {isOnline ? 'You are visible to customers for deliveries' : 'You are offline and not receiving delivery requests'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Today's Earnings</Text>
          <View style={styles.earningsRow}>
            <Text style={styles.earningsValue}>$142.50</Text>
            <Text style={styles.earningsLabel}>Total</Text>
          </View>
          <View style={styles.earningsRow}>
            <Text style={styles.earningsLabel}>Deliveries Completed</Text>
            <Text style={styles.earningsValue}>8</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Active Deliveries</Text>
          <Button
            label="No active deliveries"
            variant="outline"
            size="md"
            disabled
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Recent Earnings</Text>
          {/* List of recent deliveries would go here */}
          <Text style={styles.placeholder}>Loading...</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1, padding: 16 },
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.line,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statusLabel: { fontSize: 16, fontWeight: '800', color: C.ink },
  statusHelp: { fontSize: 14, color: C.muted, marginTop: 4 },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: C.ink, marginBottom: 12 },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  earningsValue: { fontSize: 18, fontWeight: '800', color: C.ink },
  earningsLabel: { fontSize: 14, color: C.muted },
  placeholder: { fontSize: 14, color: C.muted, textAlign: 'center', padding: 20 },
});