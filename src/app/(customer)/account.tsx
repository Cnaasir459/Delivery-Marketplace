import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/Button';

export default function CustomerAccountScreen() {
  const { user, signOut } = useApp();
  const insets = useSafeAreaInsets();

  const handleSignOut = () => {
    signOut();
    router.replace('/(auth)/account');
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 92 }]}>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Icon name="user" size={34} color={C.white} />
          </View>
          <Text style={styles.name}>{user?.name || 'SomaliDash Customer'}</Text>
          <Text style={styles.email}>{user?.email || 'Signed-in customer'}</Text>
        </View>

        <View style={styles.card}>
          <AccountRow label="Phone" value={user?.phone || 'Not provided'} icon="phone" />
          <AccountRow label="Account status" value={user?.accountStatus || 'active'} icon="shield" />
          <AccountRow label="Role" value="Customer" icon="user" />
        </View>

        <Button label="Sign Out" variant="outline" onPress={handleSignOut} full />
      </ScrollView>
    </View>
  );
}

function AccountRow({ label, value, icon }: { label: string; value: string; icon: 'phone' | 'shield' | 'user' }) {
  return (
    <View style={styles.row}>
      <Icon name={icon} size={21} color={C.muted} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { padding: 20 },
  profile: { alignItems: 'center', paddingVertical: 28 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.red,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  name: { fontSize: 22, fontWeight: '900', color: C.ink },
  email: { marginTop: 4, color: C.muted },
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  rowCopy: { flex: 1 },
  rowLabel: { color: C.muted, fontSize: 12, fontWeight: '700' },
  rowValue: { color: C.ink, fontSize: 15, fontWeight: '700', marginTop: 3 },
});
