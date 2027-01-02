import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';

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
  wanlaweyn: { latitude: 2.62, longitude: 44.9 },
  walaweyn: { latitude: 2.62, longitude: 44.9 },
};

export default function AdminMerchants() {
  const { toast } = useApp();
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pin, setPin] = useState<StorePin | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState('');

  const selectedStore = stores.find((store) => store.id === selectedId) || null;

  const loadStores = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase
      .from('stores')
      .select('id,name,address,city,latitude,longitude')
      .order('created_at', { ascending: false });
    if (queryError) {
      setError(queryError.message);
      setStores([]);
    } else {
      const rows = (data || []) as StoreRow[];
      setStores(rows);
      if (!selectedId && rows.length) {
        setSelectedId(rows[0].id);
        if (typeof rows[0].latitude === 'number' && typeof rows[0].longitude === 'number') {
          setPin({ latitude: rows[0].latitude, longitude: rows[0].longitude });
        } else {
          setPin(null);
        }
      }
    }
    setLoading(false);
  }, [selectedId]);

  useEffect(() => { void loadStores(); }, [loadStores]);

  const selectStore = (store: StoreRow) => {
    setSelectedId(store.id);
    setPin(typeof store.latitude === 'number' && typeof store.longitude === 'number'
      ? { latitude: store.latitude, longitude: store.longitude }
      : null);
  };

  const detectPin = async () => {
    setDetecting(true);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted' && permission.canAskAgain) {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (permission.status !== 'granted') throw new Error('Allow location access to detect the shop pickup point.');
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPin({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch (detectError) {
      toast(detectError instanceof Error ? detectError.message : 'Could not detect this location.', 'error');
    } finally {
      setDetecting(false);
    }
  };

  const savePin = async () => {
    if (!selectedStore || !pin || saving) return;
    setSaving(true);
    const { error: saveError } = await supabase
      .from('stores')
      .update({ latitude: pin.latitude, longitude: pin.longitude })
      .eq('id', selectedStore.id);
    setSaving(false);
    if (saveError) {
      toast(saveError.message || 'Could not save the pickup point.', 'error');
      return;
    }
    setStores((current) => current.map((store) => store.id === selectedStore.id
      ? { ...store, latitude: pin.latitude, longitude: pin.longitude }
      : store));
    toast('Store pickup location saved.');
  };

  const fallback = CITY_CENTERS[(selectedStore?.city || '').trim().toLowerCase()] || CITY_CENTERS.mogadishu;
  const center = pin || fallback;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>MARKETPLACE MANAGEMENT</Text>
        <Text style={styles.title}>Store pickup locations</Text>
        <Text style={styles.subtitle}>Stores without coordinates cannot provide accurate pickup directions to dashers. Select a store and save its actual entrance location.</Text>

        {loading ? (
          <View style={styles.state}><ActivityIndicator color={C.red} /><Text style={styles.subtitle}>Loading stores…</Text></View>
        ) : error ? (
          <View style={styles.state}><Text style={styles.error}>{error}</Text><Pressable onPress={() => void loadStores()} style={styles.action}><Text style={styles.actionText}>Retry</Text></Pressable></View>
        ) : stores.length === 0 ? (
          <View style={styles.state}><Text style={styles.subtitle}>No stores have been created yet.</Text></View>
        ) : (
          <>
            <View style={styles.storeList}>
              {stores.map((store) => (
                <Pressable key={store.id} onPress={() => selectStore(store)} style={[styles.storeItem, selectedId === store.id && styles.storeItemActive]}>
                  <Text style={[styles.storeName, selectedId === store.id && styles.storeNameActive]}>{store.name}</Text>
                  <Text style={styles.storeAddress}>{store.address} · {store.city}</Text>
                  <Text style={styles.storePinStatus}>{typeof store.latitude === 'number' && typeof store.longitude === 'number' ? 'Pickup pin saved' : 'Pickup pin missing'}</Text>
                </Pressable>
              ))}
            </View>

            {selectedStore ? (
              <>
                <View style={styles.selectedCard}>
                  <Text style={styles.selectedName}>{selectedStore.name}</Text>
                  <Text style={styles.storeAddress}>{selectedStore.address}, {selectedStore.city}</Text>
                </View>
                <View style={styles.mapHeader}>
                  <Text style={styles.instruction}>Set the pin at the real shop entrance. You can detect your current location if you are at the store, or tap the map to correct it.</Text>
                  <Pressable disabled={detecting} onPress={() => void detectPin()} style={styles.detectButton}>
                    <Text style={styles.detectText}>{detecting ? 'Detecting…' : 'Use my location'}</Text>
                  </Pressable>
                </View>
                <View style={styles.mapWrap}>
                  <Map
                    key={selectedStore.id}
                    mapStyle={MAP_STYLE}
                    style={StyleSheet.absoluteFill}
                    androidView="texture"
                    onPress={(event) => {
                      const [longitude, latitude] = event.nativeEvent.lngLat as [number, number];
                      if (Number.isFinite(latitude) && Number.isFinite(longitude)) setPin({ latitude, longitude });
                    }}
                  >
                    <Camera initialViewState={{ center: [center.longitude, center.latitude], zoom: pin ? 16 : 13 }} />
                    {pin ? <Marker id="admin-store-pin" lngLat={[pin.longitude, pin.latitude]}><View style={styles.marker}><View style={styles.markerDot} /></View></Marker> : null}
                  </Map>
                </View>
                <Text style={styles.coordinates}>{pin ? pin.latitude.toFixed(6) + ', ' + pin.longitude.toFixed(6) : 'No pickup pin selected'}</Text>
                <Pressable disabled={!pin || saving} onPress={() => void savePin()} style={[styles.saveButton, (!pin || saving) && styles.disabled]}>
                  <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save pickup location'}</Text>
                </Pressable>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingBottom: 112, gap: 12 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: C.ink, fontSize: 25, fontWeight: '900' },
  subtitle: { color: C.muted, fontSize: 12, lineHeight: 18 },
  state: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 10 },
  error: { color: C.danger, fontSize: 12, textAlign: 'center' },
  storeList: { gap: 8 },
  storeItem: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 13, padding: 12, gap: 3 },
  storeItemActive: { borderColor: C.red, backgroundColor: C.red50 },
  storeName: { color: C.ink, fontSize: 13, fontWeight: '900' },
  storeNameActive: { color: C.redInk },
  storeAddress: { color: C.muted, fontSize: 10 },
  storePinStatus: { color: C.red, fontSize: 9, fontWeight: '800', marginTop: 3 },
  selectedCard: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 13, padding: 12, gap: 4 },
  selectedName: { color: C.ink, fontSize: 14, fontWeight: '900' },
  mapHeader: { gap: 8 },
  instruction: { color: C.ink2, fontSize: 11, lineHeight: 17 },
  detectButton: { alignSelf: 'flex-start', backgroundColor: C.bgSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  detectText: { color: C.ink, fontSize: 10, fontWeight: '900' },
  mapWrap: { height: 300, borderRadius: 15, overflow: 'hidden', backgroundColor: '#E8EDF0' },
  marker: { width: 26, height: 26, borderRadius: 14, backgroundColor: C.red, borderWidth: 3, borderColor: C.white, alignItems: 'center', justifyContent: 'center', elevation: 5 },
  markerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.white },
  coordinates: { color: C.ink, fontSize: 11, fontWeight: '800' },
  action: { backgroundColor: C.red, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  actionText: { color: C.white, fontSize: 11, fontWeight: '900' },
  saveButton: { backgroundColor: C.red, borderRadius: 12, minHeight: 47, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: C.white, fontSize: 12, fontWeight: '900' },
  disabled: { opacity: 0.45 },
});
