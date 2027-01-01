import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputInstance,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { formatAddress } from '../lib/checkout';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Button } from './Button';
import { Cover } from './Cover';
import { Icon } from './Icon';

const POPULAR = ['hga', 'mgq', 'bbr', 'brm', 'bru', 'bsa'];

function HeroArt({ width }: { width: number }) {
  const { catalog } = useApp();
  const artW = Math.min(480, Math.max(350, width * 0.35));
  const artH = 380;
  const tile = (cuisine: string, w: number, h: number, pos: object) => (
    <View style={[styles.tile, { width: artW * w, height: artH * h }, pos]}>
      <Cover
        cuisine={catalog.CUISINES[cuisine] || catalog.CUISINES.pizza}
        seed={cuisine + 'hero'}
        height={artH * h - 10}
        borderRadius={19}
        style={{ width: '100%' }}
      />
    </View>
  );
  return (
    <View style={{ width: artW, height: artH }} accessible={false}>
      {tile('somali', 0.46, 0.52, { left: artW * 0.02, top: artH * 0.07, transform: [{ rotate: '-5deg' }] })}
      {tile('pizza', 0.42, 0.47, { right: 0, top: 0, transform: [{ rotate: '4deg' }] })}
      {tile('burgers', 0.44, 0.49, { left: artW * 0.21, bottom: 0, transform: [{ rotate: '3deg' }], zIndex: 2 })}
      {tile('juice', 0.38, 0.41, { right: artW * 0.05, bottom: artH * 0.02, transform: [{ rotate: '-4deg' }] })}

      <View style={[styles.chip, { left: 0, top: artH * 0.42, zIndex: 5 }]}>
        <Icon name="star" size={16} color={C.red} />
        <Text style={styles.chipMain}>4.9</Text>
        <Text style={styles.chipSmall}>Top rated near you</Text>
      </View>
      <View style={[styles.chip, { right: 0, top: artH * 0.36, zIndex: 5 }]}>
        <Icon name="scooter" size={16} color={C.red} />
        <Text style={styles.chipMain}>25–35 min</Text>
        <Text style={styles.chipSmall}>Average delivery</Text>
      </View>
    </View>
  );
}

export function Hero() {
  const { catalog, location, submitHeroAddress, pickCity } = useApp();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const rowForm = width >= 560;
  const inputRef = useRef<TextInputInstance>(null);
  const [address, setAddress] = useState(() => formatAddress(location));
  const [error, setError] = useState('');

  useEffect(() => {
    setAddress(formatAddress(location));
  }, [location]);

  const submit = () => {
    setError('');
    const res = submitHeroAddress(address);
    if (!res.ok) {
      setError(res.error);
      inputRef.current?.focus();
    }
  };

  const inputWrap = (
    <View style={[styles.inputWrap, !rowForm && styles.inputWrapMobile]}>
      <Icon name="pin" size={20} color={C.ink} />
      <TextInput
        ref={inputRef}
        testID="hero-address"
        accessibilityLabel="Enter delivery address"
        value={address}
        onChangeText={(t) => {
          setAddress(t);
          if (error) setError('');
        }}
        placeholder="Enter delivery address"
        placeholderTextColor="#8A8A8A"
        returnKeyType="search"
        onSubmitEditing={submit}
        autoCorrect={false}
        style={styles.input}
      />
    </View>
  );

  return (
    <LinearGradient colors={['#FFF8F4', '#FFEDE1', '#FFFFFF']} locations={[0, 0.58, 1]} style={styles.hero}>
      <View style={[styles.inner, wide && styles.innerWide, { paddingVertical: wide ? 42 : 26 }]}>
        <View style={{ flex: wide ? 1.05 : undefined, minWidth: 0 }}>
          <View style={styles.eyebrow}>
            <Icon name="bolt" size={14} color={C.red} />
            <Text style={styles.eyebrowText}>
              Free delivery with code <Text style={styles.b}>FREEDEL</Text> · 10% off with <Text style={styles.b}>SOMALI10</Text>
            </Text>
          </View>
          <Text style={[styles.h1, { fontSize: wide ? 54 : width < 380 ? 33 : 38, letterSpacing: wide ? -1.8 : -1.2 }]}>
            Discover restaurants near you
          </Text>
          <Text style={[styles.sub, { fontSize: wide ? 17 : 15.5 }]}>
            Bariis, baasto, burgers or a fresh mango juice — delivered across the city in minutes. Pay with EVC Plus, Zaad
            or Sahal and follow your order live.
          </Text>

          {rowForm ? (
            <View style={styles.formRow}>
              {inputWrap}
              <Button testID="hero-submit" label="Find Restaurants" size="lg" onPress={submit} haptic={false} />
            </View>
          ) : (
            <View style={{ maxWidth: 580 }}>
              {inputWrap}
              <Button testID="hero-submit" label="Find Restaurants" size="lg" full onPress={submit} haptic={false} style={{ marginTop: 10 }} />
            </View>
          )}

          {error ? (
            <Text testID="hero-error" style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}

          <View style={styles.cities}>
            <Text style={styles.citiesLabel}>Popular cities:</Text>
            {POPULAR.map((id) => {
              const c = catalog.CITIES.find((x) => x.id === id);
              if (!c) return null;
              return (
                <Pressable
                  key={id}
                  testID={'quick-city-' + id}
                  accessibilityRole="button"
                  accessibilityLabel={'Deliver in ' + c.name}
                  onPress={() => {
                    setError('');
                    pickCity(id, 'delivery');
                  }}
                  hitSlop={4}
                >
                  <Text style={styles.cityLink}>{c.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {wide ? <HeroArt width={width} /> : null}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden' },
  inner: {
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  innerWide: { flexDirection: 'row', alignItems: 'center', gap: 40, paddingHorizontal: 24 },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: '#FFD6CB',
    borderRadius: 18,
    paddingVertical: 7,
    paddingHorizontal: 12,
    maxWidth: '100%',
  },
  eyebrowText: { fontSize: 12.5, fontWeight: '600', color: '#9C1505', flexShrink: 1, lineHeight: 17 },
  b: { fontWeight: '800' },
  h1: { fontWeight: '900', color: '#161616', lineHeight: undefined, marginTop: 16, marginBottom: 12, maxWidth: 540 },
  sub: { color: '#4B4B4B', lineHeight: 24, marginBottom: 22, maxWidth: 520 },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.white,
    borderRadius: 999,
    padding: 7,
    maxWidth: 600,
    shadowColor: '#AA3C14',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  inputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 13, minWidth: 0 },
  inputWrapMobile: {
    backgroundColor: C.white,
    borderRadius: 999,
    height: 56,
    paddingHorizontal: 16,
    shadowColor: '#AA3C14',
    shadowOpacity: 0.13,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  input: { flex: 1, fontSize: 15.5, color: C.ink, height: 48, paddingVertical: 0, minWidth: 0, outlineStyle: 'none' } as object,
  error: { color: '#B3261E', fontSize: 13.5, fontWeight: '600', marginTop: 10, lineHeight: 19 },
  cities: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6, marginTop: 18 },
  citiesLabel: { fontSize: 13.5, color: C.muted, fontWeight: '600' },
  cityLink: { fontSize: 13.5, color: '#303030', fontWeight: '700', textDecorationLine: 'underline' },
  tile: {
    position: 'absolute',
    borderRadius: 24,
    backgroundColor: C.white,
    padding: 5,
    borderWidth: 0,
    shadowColor: '#783214',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
    overflow: 'visible',
  },
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.white,
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 12,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 7,
  },
  chipMain: { fontSize: 13.5, fontWeight: '800', color: C.ink },
  chipSmall: { fontSize: 11, fontWeight: '600', color: C.muted },
});
