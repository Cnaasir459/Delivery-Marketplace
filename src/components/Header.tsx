import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputInstance,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Brand } from './Brand';
import { Icon } from './Icon';
import { t } from '../lib/i18n';

export function Header() {
  const {
    filters,
    setQuery,
    topSearchOpen,
    closeTopSearch,
    language,
  } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const inputRef = useRef<TextInputInstance>(null);
  const [searchText, setSearchText] = useState(filters.query);

  useEffect(() => setSearchText(filters.query), [filters.query]);
  useEffect(() => {
    if (topSearchOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [topSearchOpen]);

  const animateBrand = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.95, duration: 80, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }),
    ]).start();
  };

  const goHome = () => {
    animateBrand();
    if (router.canGoBack()) router.back();
    else router.push('/');
  };

  const searchBox = topSearchOpen ? (
    <View style={styles.topSearch}>
      <Icon name="search" size={19} color={C.ink} />
      <TextInput
        ref={inputRef}
        testID="header-search"
        accessibilityLabel="Search restaurants, dishes, or cuisines"
        value={searchText}
        onChangeText={(text) => {
          setSearchText(text);
          setQuery(text);
        }}
        onSubmitEditing={() => inputRef.current?.blur()}
        placeholder={language === 'so' ? 'Raadi makhaayado, cunto ama noocyo' : 'Search restaurants, dishes or cuisines'}
        placeholderTextColor={C.muted}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        style={styles.searchInput}
      />
      <Pressable
        onPress={() => {
          setSearchText('');
          setQuery('');
          closeTopSearch();
        }}
        accessibilityRole="button"
        accessibilityLabel="Close search"
        style={styles.searchClose}
      >
        <Icon name="close" size={14} color={C.ink2} />
      </Pressable>
    </View>
  ) : null;

  const brandButton = (
    <Pressable onPress={goHome} accessibilityRole="button" accessibilityLabel="Go to home">
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <Brand />
      </Animated.View>
    </Pressable>
  );

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <View style={[styles.container, wide ? styles.rowWide : styles.colNarrow]}>
        {wide ? (
          <>
            {brandButton}
            {searchBox}
          </>
        ) : (
          <>
            <View style={styles.topRow}>
              {brandButton}
            </View>
            {searchBox}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: C.white,
    borderBottomWidth: 1,
    borderBottomColor: C.line2,
    zIndex: 20,
  },
  container: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 16 },
  rowWide: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72 },
  colNarrow: { paddingTop: 9, paddingBottom: 9, gap: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  topSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 48,
    marginTop: 4,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 999,
    backgroundColor: C.bgSofter,
  },
  searchInput: { flex: 1, height: 48, color: C.ink, fontSize: 15, paddingVertical: 0, outlineStyle: 'none' } as object,
  searchClose: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.line2, alignItems: 'center', justifyContent: 'center' },
  locBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    maxWidth: 265,
    flexShrink: 1,
  },
  locCopy: { minWidth: 0, flexShrink: 1 },
  locLabel: { fontSize: 10, fontWeight: '800', color: C.muted, letterSpacing: 0.5, textTransform: 'uppercase' },
  locAddr: { fontSize: 14, fontWeight: '700', color: C.ink, marginTop: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.bgSofter,
    borderRadius: 999,
    height: 45,
    paddingLeft: 15,
    paddingRight: 8,
    minWidth: 0,
    borderWidth: 1,
    borderColor: C.line,
  },
  searchClear: {
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: '#E4E4E4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0, marginLeft: 'auto' },
  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: C.red50,
    borderWidth: 1.5,
    borderColor: '#FFD2C9',
  },
  trackLabel: { fontSize: 13.5, fontWeight: '800', color: '#A31100' },
  trackDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.red },
  signInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    minWidth: 42,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#D7D7D7',
    backgroundColor: C.white,
  },
  signInLabel: { fontSize: 14, fontWeight: '800', color: C.ink },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 4,
    paddingRight: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.white,
  },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.white, fontWeight: '800', fontSize: 12.5 },
  accountName: { fontSize: 14, fontWeight: '700', color: C.ink, maxWidth: 96 },
  cartBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 21,
    height: 21,
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: C.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.white,
  },
  badgeText: { color: C.white, fontSize: 10.5, fontWeight: '800', lineHeight: 14 },
});
