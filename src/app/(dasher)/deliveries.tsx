import React, { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { DeliveryMap, type DeliveryMapCoordinate } from '../../components/DeliveryMap';
import { useApp } from '../../store/AppContext';
import { supabase } from '../../lib/supabase';
import { C } from '../../theme';
import { DASHER_LOCATION_TASK } from '../../lib/dasherLocationTask';

type Delivery = {
  id: string;
  status: string;
  created_at: string;
  order_id: string;
  pickup_latitude: number | null;
  pickup_longitude: number | null;
  dropoff_latitude: number | null;
  dropoff_longitude: number | null;
  orders?: {
    order_number: string;
    delivery_address: string;
    delivery_city: string;
    delivery_town: string | null;
    delivery_latitude: number | null;
    delivery_longitude: number | null;
    total: number;
    customer_note: string | null;
    is_test_order: boolean;
    stores?: { name?: string; address?: string; latitude?: number | null; longitude?: number | null } | null;
    order_items?: Array<{ name: string; quantity: number; unit_price: number }>;
  } | null;
};

const nextAction: Record<string, { next: string; label: string }> = {
  offered: { next: 'accepted', label: 'Accept delivery' },
  accepted: { next: 'traveling_to_pickup', label: 'Head to pickup' },
  traveling_to_pickup: { next: 'arrived_at_pickup', label: 'Arrived at store' },
  arrived_at_pickup: { next: 'picked_up', label: 'Confirm pickup' },
  picked_up: { next: 'traveling_to_customer', label: 'Start delivery' },
  traveling_to_customer: { next: 'delivered', label: 'Complete delivery' },
};

export default function DasherDeliveries() {
  const { user, toast } = useApp();
  const insets = useSafeAreaInsets();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [pins, setPins] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [trackingStatus, setTrackingStatus] = useState('');
  const [dasherProfileId, setDasherProfileId] = useState<string | null>(null);
  const [currentLocation, setCurrentLocation] = useState<DeliveryMapCoordinate | null>(null);

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    const { data: profile, error: profileError } = await supabase.from('dasher_profiles')
      .select('id').eq('user_id', user.id).maybeSingle();
    if (profileError || !profile?.id) {
      toast(profileError?.message || 'Your dasher profile could not be found.', 'error');
      setDeliveries([]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase.from('deliveries')
      .select('id,status,created_at,order_id,pickup_latitude,pickup_longitude,dropoff_latitude,dropoff_longitude,orders!inner(order_number,delivery_address,delivery_city,delivery_town,delivery_latitude,delivery_longitude,total,customer_note,is_test_order,stores(name,address,latitude,longitude),order_items(name,quantity,unit_price))')
      .or('dasher_id.eq.' + profile.id + ',and(dasher_id.is.null,status.eq.offered)')
      .order('created_at', { ascending: false });
    if (error) {
      toast(error.message || 'Could not load your deliveries.', 'error');
      setDeliveries([]);
    } else {
      setDeliveries((data || []) as unknown as Delivery[]);
    }
    setLoading(false);
  }, [user?.id, toast]);

  useEffect(() => {
    void load();
    const channel = supabase.channel('dasher-deliveries-' + (user?.id || 'current'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => { void load(); })
      .subscribe();
    const timer = setInterval(() => { void load(); }, 15000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [load, user?.id]);

  const advance = async (delivery: Delivery) => {
    const action = nextAction[delivery.status];
    if (!action || busyId) return;
    const pin = pins[delivery.id] || '';
    if (action.next === 'delivered' && !/^\d{6}$/.test(pin)) {
      toast('Enter the customer’s six-digit delivery PIN.', 'error');
      return;
    }
    setBusyId(delivery.id);
    const { error } = await supabase.rpc('transition_delivery_status', {
      target_delivery_id: delivery.id,
      next_status: action.next,
      customer_pin: action.next === 'delivered' ? pin : null,
    });
    setBusyId('');
    if (error) {
      toast(error.message || 'Could not update delivery.', 'error');
      return;
    }
    toast(action.next === 'accepted' ? 'Delivery accepted.' : 'Delivery status updated.');
    await load();
  };

  const activeStatuses = ['accepted', 'traveling_to_pickup', 'arrived_at_pickup', 'picked_up', 'traveling_to_customer'];
  const active = deliveries.filter((d) => activeStatuses.includes(d.status));
  const available = deliveries.filter((d) => d.status === 'offered');
  const historyCount = deliveries.filter((d) => ['delivered', 'cancelled'].includes(d.status)).length;
  const activeIdsKey = active.map((delivery) => delivery.id).sort().join(',');

  // Track only while an assigned delivery is active. Background updates continue
  // after the Deliveries screen is left, until the final active delivery ends.
  useEffect(() => {
    if (!user?.id) return;
    let stopped = false;
    let foregroundSubscription: Location.LocationSubscription | null = null;

    const startTracking = async () => {
      if (!activeIdsKey) {
        if (await Location.hasStartedLocationUpdatesAsync(DASHER_LOCATION_TASK)) {
          await Location.stopLocationUpdatesAsync(DASHER_LOCATION_TASK);
        }
        setTrackingStatus('');
        return;
      }

      setTrackingStatus('Requesting location permission…');
      const { data: dasher, error: dasherError } = await supabase
        .from('dasher_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (dasherError || !dasher?.id) {
        setTrackingStatus('Could not identify your dasher profile.');
        return;
      }
      setDasherProfileId(dasher.id);

      let foreground = await Location.getForegroundPermissionsAsync();
      if (foreground.status !== 'granted' && foreground.canAskAgain) {
        foreground = await Location.requestForegroundPermissionsAsync();
      }
      if (foreground.status !== 'granted') {
        setTrackingStatus('Location permission is required to share your position during a delivery.');
        return;
      }

      const publish = async (position: Location.LocationObject) => {
        if (stopped) return;
        setCurrentLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        const { error } = await supabase.from('dasher_locations').upsert({
          dasher_id: dasher.id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          heading: position.coords.heading,
          speed: position.coords.speed,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'dasher_id' });
        if (error) setTrackingStatus('Could not update live location: ' + error.message);
      };

      try {
        let background = await Location.getBackgroundPermissionsAsync();
        if (background.status !== 'granted' && background.canAskAgain) {
          background = await Location.requestBackgroundPermissionsAsync();
        }

        const initialPosition = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await publish(initialPosition);
        if (stopped) return;

        if (background.status === 'granted') {
          const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(DASHER_LOCATION_TASK);
          if (!alreadyStarted) {
            await Location.startLocationUpdatesAsync(DASHER_LOCATION_TASK, {
              accuracy: Location.Accuracy.Balanced,
              timeInterval: 10000,
              distanceInterval: 15,
              pausesUpdatesAutomatically: false,
              showsBackgroundLocationIndicator: true,
              activityType: Location.ActivityType.AutomotiveNavigation,
              foregroundService: {
                notificationTitle: 'SomaliDash delivery tracking',
                notificationBody: 'Your live location is shared with the customer during this active delivery.',
                killServiceOnDestroy: false,
              },
            });
          }
          setTrackingStatus('Live tracking is active, including while the app is in the background.');
        } else {
          foregroundSubscription = await Location.watchPositionAsync({
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 5000,
            distanceInterval: 10,
          }, (position) => { void publish(position); });
          setTrackingStatus('Live tracking is active while SomaliDash is open. Allow Always location access for background tracking.');
        }
      } catch (trackingError) {
        if (!stopped) setTrackingStatus('Live location unavailable: ' + String(trackingError));
      }
    };

    void startTracking();
    return () => {
      stopped = true;
      foregroundSubscription?.remove();
    };
  }, [user?.id, activeIdsKey]);

  useEffect(() => {
    if (!dasherProfileId) return;
    let active = true;
    const loadOwnLocation = async () => {
      const { data } = await supabase.from('dasher_locations')
        .select('latitude,longitude')
        .eq('dasher_id', dasherProfileId)
        .maybeSingle();
      if (active && data && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        setCurrentLocation({ latitude: data.latitude, longitude: data.longitude });
      }
    };
    void loadOwnLocation();
    const channel = supabase.channel('dasher-map-location-' + dasherProfileId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dasher_locations', filter: 'dasher_id=eq.' + dasherProfileId }, (payload) => {
        const next = payload.new as { latitude?: number; longitude?: number };
        if (typeof next.latitude === 'number' && typeof next.longitude === 'number') {
          setCurrentLocation({ latitude: next.latitude, longitude: next.longitude });
        }
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [dasherProfileId]);

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>SOMALIDASH / DASHER</Text>
          <Text style={styles.title}>Deliveries</Text>
          <Text style={styles.subtitle}>Live requests from customers in your delivery area.</Text>
          {trackingStatus ? <Text style={styles.trackingStatus}>{trackingStatus}</Text> : null}
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}><Text style={styles.statNumber}>{available.length}</Text><Text style={styles.statLabel}>Available</Text></View>
          <View style={styles.stat}><Text style={styles.statNumber}>{active.length}</Text><Text style={styles.statLabel}>Active</Text></View>
          <View style={styles.stat}><Text style={styles.statNumber}>{historyCount}</Text><Text style={styles.statLabel}>History</Text></View>
        </View>

        {loading ? <View style={styles.loading}><ActivityIndicator color={C.red} /><Text style={styles.subtitle}>Checking for orders…</Text></View> : null}

        {!loading && !deliveries.length ? (
          <View style={styles.empty}><View style={styles.emptyIcon}><Icon name="scooter" size={25} color={C.red} /></View><Text style={styles.emptyTitle}>No delivery requests yet</Text><Text style={styles.emptyText}>New customer orders will appear here automatically when they are placed.</Text></View>
        ) : null}

        {available.length ? <Text style={styles.sectionTitle}>Available requests</Text> : null}
        {available.map((delivery) => <DeliveryCard key={delivery.id} delivery={delivery} pin={pins[delivery.id] || ''} setPin={(value) => setPins((old) => ({ ...old, [delivery.id]: value }))} onAction={() => advance(delivery)} busy={busyId === delivery.id} />)}

        {active.length ? <Text style={styles.sectionTitle}>Your active deliveries</Text> : null}
        {active.map((delivery) => <DeliveryCard key={delivery.id} delivery={delivery} pin={pins[delivery.id] || ''} setPin={(value) => setPins((old) => ({ ...old, [delivery.id]: value }))} onAction={() => advance(delivery)} busy={busyId === delivery.id} currentLocation={currentLocation} />)}

      </ScrollView>
    </View>
  );
}

function DeliveryCard({ delivery, pin, setPin, onAction, busy, currentLocation }: { delivery: Delivery; pin: string; setPin: (value: string) => void; onAction: () => void; busy: boolean; currentLocation?: DeliveryMapCoordinate | null }) {
  const order = delivery.orders;
  const action = nextAction[delivery.status];
  const isFinalPin = delivery.status === 'traveling_to_customer';
  const pickupLocation = typeof delivery.pickup_latitude === 'number' && typeof delivery.pickup_longitude === 'number'
    ? { latitude: delivery.pickup_latitude, longitude: delivery.pickup_longitude }
    : typeof order?.stores?.latitude === 'number' && typeof order?.stores?.longitude === 'number'
      ? { latitude: order.stores.latitude, longitude: order.stores.longitude }
      : null;
  const destination = typeof delivery.dropoff_latitude === 'number' && typeof delivery.dropoff_longitude === 'number'
    ? { latitude: delivery.dropoff_latitude, longitude: delivery.dropoff_longitude }
    : typeof order?.delivery_latitude === 'number' && typeof order?.delivery_longitude === 'number'
      ? { latitude: order.delivery_latitude, longitude: order.delivery_longitude }
      : null;
  const routeTarget = ['accepted', 'traveling_to_pickup', 'arrived_at_pickup'].includes(delivery.status)
    ? pickupLocation
    : destination;
  const label: Record<string, string> = { offered: 'NEW REQUEST', accepted: 'ACCEPTED', traveling_to_pickup: 'TO PICKUP', arrived_at_pickup: 'AT STORE', picked_up: 'PICKED UP', traveling_to_customer: 'TO CUSTOMER', delivered: 'COMPLETED' };
  return (
    <View style={styles.deliveryCard}>
      <View style={styles.cardTop}><View style={styles.orderCopy}><Text style={styles.orderNumber}>{order?.order_number || 'Order'}</Text><Text style={styles.storeName}>{order?.stores?.name || 'Store'}</Text></View><View style={[styles.badge, delivery.status === 'offered' && styles.badgeNew]}><Text style={styles.badgeText}>{label[delivery.status] || delivery.status.toUpperCase()}</Text></View></View>
      {order?.is_test_order ? <View style={styles.testOrder}><Text style={styles.testOrderText}>DEMO TEST ORDER · NO PAYMENT</Text></View> : null}
      <View style={styles.addressRow}><Icon name="pin" size={16} color={C.red} /><Text style={styles.address}>{[order?.delivery_address, order?.delivery_town, order?.delivery_city].filter(Boolean).join(', ')}</Text></View>
      <View style={styles.pickupRow}><Icon name="bag" size={15} color={C.muted} /><Text style={styles.pickupText}>Pickup: {order?.stores?.address || order?.stores?.name || 'Store location'}</Text></View>
      {!['offered', 'delivered', 'cancelled'].includes(delivery.status) ? (
        pickupLocation || destination || currentLocation ? (
          <DeliveryMap
            currentLocation={currentLocation}
            pickupLocation={pickupLocation}
            destination={destination}
            routeFrom={currentLocation || undefined}
            routeTo={currentLocation ? routeTarget : null}
            height={210}
          />
        ) : (
          <View style={styles.mapUnavailable}><Text style={styles.mapUnavailableText}>Map pins are missing. Ask the merchant/customer to save accurate coordinates before navigating.</Text></View>
        )
      ) : null}
      <View style={styles.rule} />
      {(order?.order_items || []).map((item, index) => <View key={index} style={styles.itemRow}><Text style={styles.itemText}>{item.quantity} × {item.name}</Text><Text style={styles.itemText}>{'$' + Number(item.unit_price * item.quantity).toFixed(2)}</Text></View>)}
      <View style={styles.totalRow}><Text style={styles.totalLabel}>Order total</Text><Text style={styles.total}>{'$' + Number(order?.total || 0).toFixed(2)}</Text></View>
      {order?.customer_note ? <Text style={styles.note}>Customer note: {order.customer_note}</Text> : null}
      {isFinalPin ? <TextInput value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="Customer delivery PIN" placeholderTextColor={C.muted} maxLength={6} style={styles.pinInput} /> : null}
      {action ? <Pressable onPress={onAction} disabled={busy} style={[styles.actionButton, busy && { opacity: 0.6 }]}><Text style={styles.actionText}>{busy ? 'Updating…' : action.label}</Text><Icon name="arrow-right" size={16} color={C.white} /></Pressable> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  content: { padding: 17, paddingTop: 20, gap: 12 },
  heading: { marginBottom: 3 },
  eyebrow: { color: C.red, fontSize: 9, fontWeight: '900', letterSpacing: 1.3 },
  title: { color: '#1D2026', fontSize: 28, fontWeight: '900', marginTop: 5 },
  subtitle: { color: '#818995', fontSize: 12, lineHeight: 18, marginTop: 5 },
  trackingStatus: { color: C.green, fontSize: 10, lineHeight: 15, marginTop: 6, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 9, marginBottom: 5 },
  stat: { flex: 1, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12 },
  statNumber: { color: C.ink, fontSize: 21, fontWeight: '900' },
  statLabel: { color: C.muted, fontSize: 9, fontWeight: '800', marginTop: 3 },
  sectionTitle: { color: C.ink, fontSize: 16, fontWeight: '900', marginTop: 10, marginBottom: 2 },
  loading: { minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 9 },
  empty: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 22, alignItems: 'center', gap: 8 },
  emptyIcon: { width: 50, height: 50, borderRadius: 17, backgroundColor: C.red50, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: C.ink, fontSize: 16, fontWeight: '900' },
  emptyText: { color: C.muted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  deliveryCard: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 14, gap: 9 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  orderCopy: { flex: 1 },
  orderNumber: { color: C.ink, fontSize: 16, fontWeight: '900' },
  storeName: { color: C.muted, fontSize: 11, marginTop: 3 },
  badge: { backgroundColor: '#EEF0F3', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  badgeNew: { backgroundColor: '#FFF0EC' },
  testOrder: { alignSelf: 'flex-start', backgroundColor: '#FFF4E5', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  testOrderText: { color: '#8A4B08', fontSize: 8, fontWeight: '900', letterSpacing: 0.4 },
  badgeText: { color: C.red, fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  address: { color: C.ink2, fontSize: 12, lineHeight: 17, flex: 1 },
  pickupRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  pickupText: { color: C.muted, fontSize: 11, lineHeight: 16, flex: 1 },
  mapUnavailable: { backgroundColor: '#F1F3F5', borderRadius: 11, padding: 12 },
  mapUnavailableText: { color: C.muted, fontSize: 10, lineHeight: 15 },
  rule: { height: 1, backgroundColor: C.line, marginVertical: 2 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  itemText: { color: C.ink2, fontSize: 11 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
  totalLabel: { color: C.ink, fontSize: 12, fontWeight: '900' },
  total: { color: C.ink, fontSize: 14, fontWeight: '900' },
  note: { color: C.muted, fontSize: 10, lineHeight: 15, backgroundColor: '#F7F7F8', borderRadius: 9, padding: 8 },
  pinInput: { height: 46, borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingHorizontal: 12, color: C.ink, backgroundColor: '#FAFAFB' },
  actionButton: { backgroundColor: C.red, borderRadius: 12, minHeight: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  actionText: { color: C.white, fontSize: 12, fontWeight: '900' },
});