import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';

export default function AdminApplications() {
  return (
    <View style={styles.root}>
      <View style={styles.content}>
        <Text style={styles.title}>Applications</Text>
        <Text style={styles.subtitle}>Review marketplace role applications.</Text>
        <Pressable style={styles.card} onPress={() => router.push('/(admin)/dasher-applications')}>
          <View style={styles.icon}>
            <Icon name="scooter" size={26} color={C.red} />
          </View>
          <View style={styles.copy}>
            <Text style={styles.cardTitle}>Dasher Applications</Text>
            <Text style={styles.cardText}>Inspect and approve delivery partners.</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { padding: 20 },
  title: { fontSize: 28, fontWeight: '900', color: C.ink },
  subtitle: { color: C.muted, marginTop: 6, marginBottom: 20 },
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center' },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.bgSofter, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, marginLeft: 14 },
  cardTitle: { color: C.ink, fontSize: 17, fontWeight: '900' },
  cardText: { color: C.muted, marginTop: 4 },
});
