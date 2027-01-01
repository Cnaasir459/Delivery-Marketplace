import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

export function BottomNav() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { openCart, topSearchOpen, openTopSearch, closeTopSearch, language } = useApp();
  const home = pathname === '/';

  const goHome = () => router.replace('/');
  const openSearch = () => {
    if (topSearchOpen) closeTopSearch();
    else {
      openTopSearch();
      if (!home) router.replace('/');
    }
  };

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
          <Icon name="search" size={22} color={topSearchOpen ? C.red : C.muted} />
          <Text style={[styles.label, topSearchOpen && styles.labelActive]}>{t(language, 'search')}</Text>
        </Pressable>
        <Pressable
          onPress={() => router.replace('/?view=saved')}
          accessibilityRole="button"
          accessibilityLabel="Saved restaurants"
          style={styles.item}
        >
          <Icon name="heart" size={22} color={C.muted} />
          <Text style={styles.label}>{t(language, 'saved')}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/account')} accessibilityRole="button" accessibilityLabel="Account" style={styles.item}>
          <Icon name="user" size={22} color={C.muted} />
          <Text style={styles.label}>{t(language, 'account')}</Text>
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
  item: { minWidth: 58, alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconWrap: { width: 38, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: C.red },
  label: { fontSize: 10.5, fontWeight: '700', color: C.muted },
  labelActive: { color: C.ink },
});
