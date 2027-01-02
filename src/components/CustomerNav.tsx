/**
 * CUSTOMER BOTTOM NAVIGATION
 * 
 * Role-specific navigation for the Customer app experience.
 * Shows: Home, Search, Orders, Saved, Account, Cart
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname, useGlobalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

export function CustomerNav() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ view?: string }>();
  const { openCart, language } = useApp();
  
  const saved = pathname.includes('saved') || params.view === 'saved';
  const home = (pathname === '/(customer)' || pathname === '/(customer)/') && !saved;
  const orders = pathname.startsWith('/(customer)/orders') || pathname.startsWith('/orders');
  const assistant = pathname.startsWith('/(customer)/assistant');
  const account = pathname.startsWith('/(customer)/account') || pathname.startsWith('/account');
  const search = pathname.startsWith('/(customer)/search') || pathname.startsWith('/search');

  const goHome = () => router.replace('/(customer)' as any);
  
  const openSearch = () => router.push('/(customer)/search' as any);

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]} pointerEvents="box-none">
      <View style={styles.nav}>
        <Pressable onPress={goHome} accessibilityRole="button" accessibilityLabel="Home" style={styles.item}>
          <View style={[styles.iconWrap, home && styles.iconWrapActive]}>
            <Icon name="home" size={21} color={home ? C.white : C.muted} />
          </View>
          <Text style={[styles.label, home && styles.labelActive]}>{t(language, 'home')}</Text>
        </Pressable>
        
        <Pressable onPress={openSearch} accessibilityRole="button" accessibilityLabel="Search" style={styles.item}>
          <Icon name="search" size={22} color={search ? C.red : C.muted} />
          <Text style={[styles.label, search && styles.labelActive]}>{t(language, 'search')}</Text>
        </Pressable>
        
        <Pressable onPress={() => router.push('/(customer)/orders' as any)} accessibilityRole="button" accessibilityLabel="Orders" style={styles.item}>
          <Icon name="bag-fill" size={22} color={orders ? C.red : C.muted} />
          <Text style={[styles.label, orders && styles.labelActive]}>{language === 'so' ? 'Dalabyo' : 'Orders'}</Text>
        </Pressable>

        <Pressable
          onPress={() => router.replace('/(customer)/?view=saved' as any)}
          accessibilityRole="button"
          accessibilityLabel={"Saved restaurants"}
          style={styles.item}
        >
          <Icon name="heart" size={22} color={saved ? C.red : C.muted} />
          <Text style={[styles.label, saved && styles.labelActive]}>{t(language, 'saved')}</Text>
        </Pressable>
        
        <Pressable onPress={() => router.push('/(customer)/account' as any)} accessibilityRole="button" accessibilityLabel="Account" style={styles.item}>
          <Icon name="user" size={22} color={account ? C.red : C.muted} />
          <Text style={[styles.label, account && styles.labelActive]}>{t(language, 'account')}</Text>
        </Pressable>
        
        <Pressable onPress={() => router.push('/(customer)/assistant' as any)} accessibilityRole="button" accessibilityLabel="Dhaqso AI" style={styles.item}>
          <Icon name="chat" size={22} color={assistant ? C.red : C.muted} />
          <Text style={[styles.label, assistant && styles.labelActive]}>AI</Text>
        </Pressable>

        <Pressable onPress={openCart} accessibilityRole="button" accessibilityLabel="Open cart" style={styles.item}>
          <Icon name="bag" size={22} color={C.muted} />
          <Text style={styles.label}>{t(language, 'cart')}</Text>
        </Pressable>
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
    backgroundColor: C.white,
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
  iconWrapActive: { backgroundColor: C.red },
  label: { fontSize: 10.5, fontWeight: '700', color: C.muted },
  labelActive: { color: C.ink },
});