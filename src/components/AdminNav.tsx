import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

export function AdminNav() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { language } = useApp();

  const navItems = [
    { key: 'overview', label: t(language, 'overview'), icon: 'home' as const, active: pathname.includes('/overview') || pathname === '/(admin)' },
    { key: 'customers', label: language === 'so' ? 'Isticmaalayaal' : 'Users', icon: 'user' as const, active: pathname.startsWith('/(admin)/customers') },
    { key: 'applications', label: language === 'so' ? 'Codsiyo' : 'Applications', icon: 'clock' as const, active: pathname.startsWith('/(admin)/applications') || pathname.startsWith('/(admin)/dasher-applications') || pathname.startsWith('/(admin)/merchant-applications') },
    { key: 'dashers', label: t(language, 'dashers'), icon: 'scooter' as const, active: pathname.startsWith('/(admin)/dashers') },
    { key: 'orders', label: t(language, 'orders'), icon: 'bag' as const, active: pathname.startsWith('/(admin)/orders') },
  ];

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]} pointerEvents="box-none">
      <View style={styles.nav}>
        {navItems.map((item) => (
          <Pressable key={item.key} onPress={() => router.replace(('/(admin)/' + item.key) as any)} accessibilityRole="button" accessibilityLabel={item.label} style={styles.item}>
            <View style={[styles.iconWrap, item.active && styles.iconWrapActive]}>
              <Icon name={item.icon} size={19} color={item.active ? C.white : '#858D98'} />
            </View>
            <Text style={[styles.label, item.active && styles.labelActive]} numberOfLines={1}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 100 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', minHeight: 70, backgroundColor: '#FFFFFF', paddingTop: 8, paddingHorizontal: 5, borderTopWidth: 1, borderTopColor: '#ECEEF2', shadowColor: '#000000', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 10 },
  item: { minWidth: 54, alignItems: 'center', justifyContent: 'center', gap: 3, flex: 1 },
  iconWrap: { width: 38, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: C.red },
  label: { fontSize: 9, fontWeight: '700', color: '#9299A4', textAlign: 'center' },
  labelActive: { color: '#252832', fontWeight: '900' },
});