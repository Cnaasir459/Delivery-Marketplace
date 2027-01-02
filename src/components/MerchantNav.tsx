/**
 * MERCHANT BOTTOM NAVIGATION
 * 
 * Role-specific navigation for the Merchant app experience.
 * Shows: Dashboard, Orders, Products, Analytics, Settings
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

export function MerchantNav() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { language } = useApp();
  
  const dashboard = pathname === '/(merchant)' || pathname === '/(merchant)/' || pathname === '/(merchant)/dashboard';
  const orders = pathname.startsWith('/(merchant)/orders') || pathname.startsWith('/(merchant)/order/');
  const products = pathname.startsWith('/(merchant)/products') || pathname === '/(merchant)/product/';
  const analytics = pathname === '/(merchant)/analytics';
  const settings = pathname === '/(merchant)/settings';

  const navItems = [
    { key: 'dashboard', label: t(language, 'dashboard'), icon: 'home' as const, active: dashboard },
    { key: 'orders', label: t(language, 'orders'), icon: 'bag' as const, active: orders },
    { key: 'products', label: t(language, 'products'), icon: 'menu' as const, active: products },
    { key: 'analytics', label: t(language, 'analytics'), icon: 'work' as const, active: analytics },
    { key: 'settings', label: t(language, 'settings'), icon: 'edit' as const, active: pathname === '/(merchant)/assistant' },
    { key: 'settings', label: t(language, 'settings'), icon: 'edit' as const, active: settings },
    { key: 'assistant', label: 'AI', icon: 'chat' as const, active: pathname === '/(merchant)/assistant' },
  ];

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]} pointerEvents="box-none">
      <View style={styles.nav}>
        {navItems.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => router.replace(`/(merchant)/${item.key}` as any)}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={styles.item}
          >
            <View style={[styles.iconWrap, item.active && styles.iconWrapActive]}>
              <Icon name={item.icon} size={22} color={item.active ? C.white : C.muted} />
            </View>
            <Text style={[styles.label, item.active && styles.labelActive]}>{item.label}</Text>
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
  item: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconWrap: { width: 38, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: C.indigo },
  label: { fontSize: 10.5, fontWeight: '700', color: C.muted },
  labelActive: { color: C.ink },
});