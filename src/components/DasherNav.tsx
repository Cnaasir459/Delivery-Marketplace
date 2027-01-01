/**
 * DASHER BOTTOM NAVIGATION
 * 
 * Role-specific navigation for the Dasher (delivery courier) app experience.
 * Shows: Dashboard, Deliveries, Earnings, Profile
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

export function DasherNav() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { language } = useApp();
  
  const dashboard = pathname === '/(dasher)' || pathname === '/(dasher)/' || pathname === '/(dasher)/dashboard';
  const deliveries = pathname.startsWith('/(dasher)/deliveries') || pathname.startsWith('/(dasher)/delivery/');
  const history = pathname === '/(dasher)/history';
  const earnings = pathname === '/(dasher)/earnings';
  const profile = pathname === '/(dasher)/profile';

  const navItems = [
    { key: 'dashboard', label: t(language, 'dashboard'), icon: 'home' as const, active: dashboard },
    { key: 'deliveries', label: t(language, 'deliveries'), icon: 'bag' as const, active: deliveries },
    { key: 'history', label: 'History', icon: 'clock' as const, active: history },
    { key: 'earnings', label: t(language, 'earnings'), icon: 'bolt' as const, active: earnings },
    { key: 'profile', label: t(language, 'profile'), icon: 'user' as const, active: profile },
  ];

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]} pointerEvents="box-none">
      <View style={styles.nav}>
        {navItems.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => router.replace(`/(dasher)/${item.key}` as any)}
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
  item: { minWidth: 58, alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconWrap: { width: 38, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: C.red },
  label: { fontSize: 10.5, fontWeight: '700', color: C.muted },
  labelActive: { color: C.ink },
});