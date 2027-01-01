/**
 * ADMIN BOTTOM NAVIGATION
 * 
 * Role-specific navigation for the Admin Dashboard.
 * Shows: Overview, Users, Applications, Orders, Reports, Settings
 */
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
  
  const overview = pathname === '/(admin)' || pathname === '/(admin)/' || pathname === '/(admin)/overview';
  const customers = pathname.startsWith('/(admin)/customers');
  const merchants = pathname.startsWith('/(admin)/merchants') || pathname === '/(admin)/merchants/admin';
  const dashers = pathname.startsWith('/(admin)/dashers');
  const orders = pathname.startsWith('/(admin)/orders') || pathname === '/(admin)/delivery';
  const reports = pathname === '/(admin)/reports' || pathname === '/(admin)/analytics';
  const settings = pathname === '/(admin)/settings';

  const navItems = [
    { key: 'overview', label: t(language, 'overview'), icon: 'home' as const, active: overview },
    { key: 'customers', label: t(language, 'customers'), icon: 'user' as const, active: customers },
    { key: 'merchants', label: t(language, 'merchants'), icon: 'bag' as const, active: merchants },
    { key: 'dashers', label: t(language, 'dashers'), icon: 'work' as const, active: dashers },
    { key: 'orders', label: t(language, 'orders'), icon: 'card' as const, active: orders },
  ];

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]} pointerEvents="box-none">
      <View style={styles.nav}>
        {navItems.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => router.replace(`/(admin)/${item.key}` as any)}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={styles.item}
          >
            <View style={[styles.iconWrap, item.active && styles.iconWrapActive]}>
              <Icon name={item.icon} size={22} color={item.active ? C.white : C.muted} />
            </View>
            <Text style={[styles.label, item.active && styles.labelActive]} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    minHeight: 68,
    backgroundColor: C.bg,
    paddingTop: 8,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: C.line,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  item: { minWidth: 58, alignItems: 'center', justifyContent: 'center', gap: 3, flex: 1 },
  iconWrap: { width: 38, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: C.indigo },
  label: { fontSize: 9, fontWeight: '700', color: C.muted, textAlign: 'center', lineHeight: 12 },
  labelActive: { color: C.ink },
});