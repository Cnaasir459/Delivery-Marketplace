import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';

export type MapPinCoordinate = { latitude: number; longitude: number };

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const CITY_CENTERS: Record<string, MapPinCoordinate> = {
  mogadishu: { latitude: 2.0469, longitude: 45.3182 },
  afgooye: { latitude: 2.1381, longitude: 45.1212 },
  afgoye: { latitude: 2.1381, longitude: 45.1212 },
  wanlaweyn: { latitude: 2.6200, longitude: 44.9000 },
  walaweyn: { latitude: 2.6200, longitude: 44.9000 },
};

export function AddressPinPicker({
  city,
  value,
  onChange,
  height = 210,
}: {
  city: string;
  value: MapPinCoordinate | null;
  onChange: (coordinate: MapPinCoordinate) => void;
  height?: number;
}) {
  const cameraRef = useRef<any>(null);
  const fallback = CITY_CENTERS[city.trim().toLowerCase()] || CITY_CENTERS.mogadishu;
  const center = value || fallback;

  useEffect(() => {
    cameraRef.current?.easeTo({
      center: [center.longitude, center.latitude],
      duration: 350,
    });
  }, [center.latitude, center.longitude]);

  return (
    <View style={[styles.container, { height }]}>
      <Map
        mapStyle={MAP_STYLE}
        style={StyleSheet.absoluteFill}
        androidView="texture"
        onPress={(event) => {
          const [longitude, latitude] = event.nativeEvent.lngLat as [number, number];
          if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
            onChange({ latitude, longitude });
          }
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: [center.longitude, center.latitude], zoom: value ? 16 : 13 }}
        />
        {value ? (
          <Marker id="customer-delivery-pin" lngLat={[value.longitude, value.latitude]}>
            <View style={styles.pinOuter}><View style={styles.pinInner} /></View>
          </Marker>
        ) : null}
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', borderRadius: 13, overflow: 'hidden', backgroundColor: '#E8EDF0' },
  pinOuter: { width: 27, height: 27, borderRadius: 14, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: '#E23B35', alignItems: 'center', justifyContent: 'center', elevation: 5 },
  pinInner: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' },
});
