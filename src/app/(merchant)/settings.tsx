import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { AccountLanguageSettings } from '../../components/AccountLanguageSettings';

type StoreRow = {
  id: string;
  name: string;
  address: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
};

type StorePin = { latitude: number; longitude: number };

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const CITY_CENTERS: Record<string, StorePin> = {
  mogadishu: { latitude: 2.0469, longitude: 45.3182 },
  afgooye: { latitude: 2.1381, longitude: 45.1212 },
  afgoye: { latitude: 2.1381, longitude: 45.1212 },
  wanlaweyn: { latitude: 2.6200, longitude: 44.9000 },
  walaweyn: { latitude: 2.6200, longitude: 44.9000 },
};

export default function MerchantSettings() {
  const { user, toast } = useApp();
  const [store, setStore] = useState<StoreRow | null>(null);
  const [selectedPin, setSelectedPin] = useState<StorePin | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadStore = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      setError('Sign in with your merchant account to manage the shop location.');
      return;
    }
    const { data, error: fetchError } = await supabase
      .from('stores')
      .select('id,name,address,city,latitude,longitude')
      .eq('owner_id', user.id)
      .maybeSingle();
    if (fetchError) {
      setError(fetchError.message);
    } else if (!data) {
      setError('No shop is linked to this merchant account yet. Contact the SomaliDash administrator.');
    } else {
      const next = data as StoreRow;
      setStore(next);
      if (typeof next.latitude === 'number' && typeof next.longitude === 'number') {
        setSelectedPin({ latitude: next.latitude, longitude: next.longitude });
      }
      setError('');
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { void loadStore(); }, [loadStore]);

  const savePin = async () => {
    if (!store || !selectedPin || saving) return;
    setSaving(true);
    const { error: saveError } = await supabase
      .from('stores')
      .update({ latitude: selectedPin.latitude, longitude: selectedPin.longitude })
      .eq('id', store.id);
    setSaving(false);
    if (saveError) {
      toast(saveError.message || 'Could not save the shop location.', 'error');
      return;
    }
    setStore({ ...store, latitude: selectedPin.latitude, longitude: selectedPin.longitude });
    toast('Shop map pin saved.');
  };

  const center = selectedPin || CITY_CENTERS[(store?.city || '').trim().toLowerCase()] || CITY_CENTERS.mogadishu;

  return (
    <View style={styles.root}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>BUSINESS SETTINGS</Text>
        <Text style={styles.title}>Shop location</Text>
        <Text style={styles.subtitle}>Set the exact shop entrance so dashers can navigate to the correct pickup point.</Text>
      </View>
      {loading ? (
        <View style={styles.state}><ActivityIndicator color={C.red} /><Text style={styles.subtitle}>Loading shop details…</Text></View>
      ) : error ? (
        <View style={styles.state}><Text style={styles.error}>{error}</Text><Pressable onPress={() => { setLoading(true); void loadStore(); }} style={styles.secondaryButton}><Text style={styles.secondaryText}>Retry</Text></Pressable></View>
      ) : store ? (
        <>
          <View style={styles.storeCard}>
            <Text style={styles.storeName}>{store.name}</Text>
            <Text style={styles.storeAddress}>{store.address}</Text>
          </View>
          <Text style={styles.instruction}>Tap the map at your shop's actual entrance. Do not select the center of the neighborhood.</Text>
          <View style={styles.mapWrap}>
            <Map
              key={store.id}
              mapStyle={MAP_STYLE}
              style={StyleSheet.absoluteFill}
              androidView="texture"
              onPress={(event) => {
                const [longitude, latitude] = event.nativeEvent.lngLat as [number, number];
                if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
                  setSelectedPin({ latitude, longitude });
                }
              }}
            >
              <Camera initialViewState={{ center: [center.longitude, center.latitude], zoom: selectedPin ? 16 : 14 }} />
              {selectedPin ? (
                <Marker id="merchant-store-pin" lngLat={[selectedPin.longitude, selectedPin.latitude]}>
                  <View style={styles.marker}><View style={styles.markerDot} /></View>
                </Marker>
              ) : null}
            </Map>
          </View>
          <View style={styles.coordinateCard}>
            <Text style={styles.coordinateLabel}>SELECTED SHOP COORDINATES</Text>
            <Text style={styles.coordinates}>{selectedPin ? selectedPin.latitude.toFixed(6) + ', ' + selectedPin.longitude.toFixed(6) : 'Tap the map to place your shop pin'}</Text>
            {selectedPin ? <Pressable onPress={() => setSelectedPin(null)}><Text style={styles.clearText}>Clear selection</Text></Pressable> : null}
          </View>
          <Pressable disabled={!selectedPin || saving} onPress={() => void savePin()} style={[styles.saveButton, (!selectedPin || saving) && styles.disabled]}>
            <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save shop location'}</Text>
          </Pressable>
            <AccountLanguageSettings />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, padding: 16, gap: 12 },
  heading: { gap: 5 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: C.ink, fontSize: 26, fontWeight: '900' },
  subtitle: { color: C.muted, fontSize: 12, lineHeight: 18 },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  error: { color: C.ink2, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  storeCard: { backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 13, gap: 4 },
  storeName: { color: C.ink, fontSize: 15, fontWeight: '900' },
  storeAddress: { color: C.muted, fontSize: 11 },
  instruction: { color: C.ink2, fontSize: 11, lineHeight: 17 },
  mapWrap: { height: 330, borderRadius: 16, overflow: 'hidden', backgroundColor: '#E8EDF0' },
  marker: { width: 26, height: 26, borderRadius: 14, backgroundColor: C.red, borderWidth: 3, borderColor: C.white, alignItems: 'center', justifyContent: 'center', elevation: 5 },
  markerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.white },
  coordinateCard: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 13, padding: 12, gap: 5 },
  coordinateLabel: { color: C.muted, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  coordinates: { color: C.ink, fontSize: 12, fontWeight: '800' },
  clearText: { color: C.red, fontSize: 10, fontWeight: '800', marginTop: 3 },
  saveButton: { backgroundColor: C.red, borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: C.white, fontSize: 12, fontWeight: '900' },
  disabled: { opacity: 0.45 },
  secondaryButton: { backgroundColor: C.red50, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  secondaryText: { color: C.red, fontSize: 11, fontWeight: '900' },
});
