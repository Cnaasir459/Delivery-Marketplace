import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../../theme';
import { Icon } from '../../components/Icon';
import { Brand } from '../../components/Brand';

const options = [
  { role: 'customer', title: 'Customer', description: 'Browse, order and track deliveries.', icon: 'bag' as const },
  { role: 'dasher', title: 'Dasher', description: 'Accept deliveries and manage earnings.', icon: 'scooter' as const },
  { role: 'merchant', title: 'Merchant', description: 'Manage your business, menu and orders.', icon: 'utensils' as const },
];

export default function AccountTypeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.brand}><Brand size="md" /></View>
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Choose how you want to use Dhaqso.</Text>
        {options.map((option) => (
          <Pressable
            key={option.role}
            style={styles.option}
            onPress={() => router.push({ pathname: '/(auth)/register/[role]', params: { role: option.role } })}
          >
            <View style={styles.icon}>
              <Icon name={option.icon} size={26} color={C.red} />
            </View>
            <View style={styles.copy}>
              <Text style={styles.optionTitle}>{option.title}</Text>
              <Text style={styles.optionDescription}>{option.description}</Text>
            </View>
          </Pressable>
        ))}
        <Pressable onPress={() => router.replace('/(auth)/account')} style={styles.signIn}>
          <Text style={styles.signInText}>Already have an account? Sign in</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  content: { padding: 20, paddingTop: 28 },
  brand: { marginBottom: 22 },
  title: { fontSize: 28, fontWeight: '900', color: C.ink },
  subtitle: { color: C.muted, fontSize: 15, lineHeight: 21, marginTop: 8, marginBottom: 24 },
  option: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.bgSofter, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, marginLeft: 14 },
  optionTitle: { color: C.ink, fontSize: 17, fontWeight: '900' },
  optionDescription: { color: C.muted, marginTop: 4, lineHeight: 19 },
  signIn: { marginTop: 16 },
  signInText: { color: C.red, fontWeight: '800', textAlign: 'center' },
});
