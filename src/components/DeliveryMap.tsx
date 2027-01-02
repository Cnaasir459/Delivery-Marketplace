import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';

export type DeliveryMapCoordinate = {
  latitude: number;
  longitude: number;
};

type RouteGeometry = {
  type: 'LineString';
  coordinates: [number, number][];
};

type RouteResponse = {
  routes?: Array<{
    geometry?: RouteGeometry;
    duration?: number;
    distance?: number;
  }>;
  code?: string;
  message?: string;
};

type DeliveryMapProps = {
  currentLocation?: DeliveryMapCoordinate | null;
  pickupLocation?: DeliveryMapCoordinate | null;
  destination?: DeliveryMapCoordinate | null;
  routeFrom?: DeliveryMapCoordinate | null;
  routeTo?: DeliveryMapCoordinate | null;
  height?: number;
};

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const ROUTING_URL = 'https://valhalla1.openstreetmap.de/route';
const ROUTE_REFRESH_DISTANCE_METERS = 300;

function isValidCoordinate(value?: DeliveryMapCoordinate | null): value is DeliveryMapCoordinate {
  return !!value &&
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    Math.abs(value.latitude) <= 90 &&
    Math.abs(value.longitude) <= 180;
}

function distanceMeters(a: DeliveryMapCoordinate, b: DeliveryMapCoordinate): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const deltaLat = radians(b.latitude - a.latitude);
  const deltaLon = radians(b.longitude - a.longitude);
  const value = Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function MapPin({ label, color }: { label: string; color: string }) {
  return (
    <View style={styles.markerWrap}>
      <View style={[styles.marker, { backgroundColor: color }]}>
        <View style={styles.markerDot} />
      </View>
      <View style={styles.markerLabel}>
        <Text style={styles.markerLabelText}>{label}</Text>
      </View>
    </View>
  );
}

export function DeliveryMap({
  currentLocation,
  pickupLocation,
  destination,
  routeFrom,
  routeTo,
  height = 250,
}: DeliveryMapProps) {
  const [routeGeometry, setRouteGeometry] = useState<RouteGeometry | null>(null);
  const [routeSummary, setRouteSummary] = useState<{ distance: number; duration: number } | null>(null);
  const [routeMessage, setRouteMessage] = useState('');
  const requestSequence = useRef(0);
  const cameraRef = useRef<any>(null);
  const lastRequested = useRef<{ origin: DeliveryMapCoordinate; target: DeliveryMapCoordinate } | null>(null);

  const validCurrent = isValidCoordinate(currentLocation) ? currentLocation : null;
  const validPickup = isValidCoordinate(pickupLocation) ? pickupLocation : null;
  const validDestination = isValidCoordinate(destination) ? destination : null;
  const origin = isValidCoordinate(routeFrom) ? routeFrom : validCurrent || validPickup;
  const target = isValidCoordinate(routeTo) ? routeTo : validDestination;

  const visibleCoordinates = [validCurrent, validPickup, validDestination].filter(
    (point): point is DeliveryMapCoordinate => !!point
  );
  const center = useMemo(() => {
    if (!visibleCoordinates.length) return { latitude: 2.0469, longitude: 45.3182 };
    return {
      latitude: visibleCoordinates.reduce((sum, point) => sum + point.latitude, 0) / visibleCoordinates.length,
      longitude: visibleCoordinates.reduce((sum, point) => sum + point.longitude, 0) / visibleCoordinates.length,
    };
  }, [validCurrent?.latitude, validCurrent?.longitude, validPickup?.latitude, validPickup?.longitude, validDestination?.latitude, validDestination?.longitude]);

  useEffect(() => {
    if (!origin || !target) {
      requestSequence.current += 1;
      setRouteGeometry(null);
      setRouteSummary(null);
      setRouteMessage('');
      lastRequested.current = null;
      return;
    }

    const previous = lastRequested.current;
    if (
      previous &&
      distanceMeters(previous.origin, origin) < ROUTE_REFRESH_DISTANCE_METERS &&
      distanceMeters(previous.target, target) < 10
    ) {
      return;
    }

    lastRequested.current = { origin, target };
    const requestId = ++requestSequence.current;
    setRouteMessage('Calculating road route…');

    void fetch(ROUTING_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Id': 'somalidash-mobile',
      },
      body: JSON.stringify({
        locations: [
          { lat: origin.latitude, lon: origin.longitude, type: 'break' },
          { lat: target.latitude, lon: target.longitude, type: 'break' },
        ],
        costing: 'motor_scooter',
        units: 'kilometers',
        format: 'osrm',
        shape_format: 'geojson',
        overview: 'full',
        steps: true,
      }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Routing service returned ' + response.status);
        return await response.json() as RouteResponse;
      })
      .then((data) => {
        if (requestId !== requestSequence.current) return;
        const route = data.routes?.[0];
        const geometry = route?.geometry;
        if (!geometry || geometry.type !== 'LineString' || !Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2) {
          setRouteGeometry(null);
          setRouteSummary(null);
          setRouteMessage(data.message || 'Road route is unavailable for these coordinates.');
          return;
        }
        setRouteGeometry(geometry);
        setRouteSummary({
          distance: Number(route.distance || 0),
          duration: Number(route.duration || 0),
        });
        setRouteMessage('');
      })
      .catch((error: unknown) => {
        if (requestId !== requestSequence.current) return;
        setRouteGeometry(null);
        setRouteSummary(null);
        setRouteMessage(error instanceof Error ? 'Route unavailable: ' + error.message : 'Route unavailable right now.');
      });
  }, [origin?.latitude, origin?.longitude, target?.latitude, target?.longitude]);

  useEffect(() => {
    cameraRef.current?.easeTo({
      center: [center.longitude, center.latitude],
      duration: 450,
    });
  }, [center.latitude, center.longitude]);

  const routeFeature = useMemo(() => {
    if (!routeGeometry) return null;
    return {
      type: 'Feature' as const,
      properties: {},
      geometry: routeGeometry,
    };
  }, [routeGeometry]);

  return (
    <View style={styles.wrapper}>
      <View style={[styles.container, { height }]}>
      <Map mapStyle={MAP_STYLE} style={StyleSheet.absoluteFill} androidView="texture">
        <Camera ref={cameraRef} initialViewState={{ center: [center.longitude, center.latitude], zoom: 13 }} />
        {routeFeature ? (
          <GeoJSONSource id="delivery-route" data={routeFeature}>
            <Layer
              id="delivery-route-line"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{ 'line-color': '#E23B35', 'line-width': 5, 'line-opacity': 0.9 }}
            />
          </GeoJSONSource>
        ) : null}
        {validPickup ? (
          <Marker id="delivery-pickup" lngLat={[validPickup.longitude, validPickup.latitude]}>
            <MapPin label="SHOP" color="#E29A22" />
          </Marker>
        ) : null}
        {validDestination ? (
          <Marker id="delivery-destination" lngLat={[validDestination.longitude, validDestination.latitude]}>
            <MapPin label="CUSTOMER" color="#E23B35" />
          </Marker>
        ) : null}
        {validCurrent ? (
          <Marker id="delivery-dasher" lngLat={[validCurrent.longitude, validCurrent.latitude]}>
            <MapPin label="DASHER" color="#246BCE" />
          </Marker>
        ) : null}
      </Map>
      </View>
      {routeMessage || routeSummary ? (
        <View style={styles.routeBanner} pointerEvents="none">
          {routeMessage ? (
            <View style={styles.routeMessage}>
              {routeMessage.startsWith('Calculating') ? <ActivityIndicator size="small" color="#E23B35" /> : null}
              <Text style={styles.routeStatusText}>{routeMessage}</Text>
            </View>
          ) : null}
          {routeSummary ? (
            <Text style={styles.routeSummaryText}>
              {(routeSummary.distance < 1 ? Math.round(routeSummary.distance * 1000) + ' m' : routeSummary.distance.toFixed(1) + ' km') +
                ' · ' + Math.max(1, Math.round(routeSummary.duration / 60)) + ' min'}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: '100%', gap: 7 },
  container: { width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: '#E8EDF0' },
  markerWrap: { alignItems: 'center', minWidth: 54 },
  marker: { width: 25, height: 25, borderRadius: 13, borderWidth: 3, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  markerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' },
  markerLabel: { marginTop: 3, borderRadius: 5, backgroundColor: '#FFFFFF', paddingHorizontal: 5, paddingVertical: 2, elevation: 3 },
  markerLabelText: { color: '#20242B', fontSize: 7, fontWeight: '900' },
  routeBanner: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EBEF', paddingHorizontal: 11, paddingVertical: 7 },
  routeMessage: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  routeStatusText: { flex: 1, color: '#454B54', fontSize: 9, fontWeight: '700' },
  routeSummaryText: { color: '#20242B', fontSize: 10, fontWeight: '900' },
});
