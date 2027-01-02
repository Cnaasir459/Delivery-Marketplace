import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { supabase } from './supabase';

export const DASHER_LOCATION_TASK = 'somalidash-dasher-background-location';
const ACTIVE_DELIVERY_STATES = [
  'accepted',
  'traveling_to_pickup',
  'arrived_at_pickup',
  'picked_up',
  'traveling_to_customer',
];

TaskManager.defineTask(DASHER_LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;

  const locations = (data as { locations?: Location.LocationObject[] }).locations;
  const position = locations?.[locations.length - 1];
  if (!position) return;

  const { data: authData, error: authError } = await supabase.auth.getUser();
  const user = authData?.user;
  if (authError || !user) return;

  const { data: dasher, error: dasherError } = await supabase
    .from('dasher_profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (dasherError || !dasher?.id) return;

  const { data: activeDelivery, error: deliveryError } = await supabase
    .from('deliveries')
    .select('id')
    .eq('dasher_id', dasher.id)
    .in('status', ACTIVE_DELIVERY_STATES)
    .limit(1)
    .maybeSingle();
  if (deliveryError) return;
  if (!activeDelivery) {
    if (await Location.hasStartedLocationUpdatesAsync(DASHER_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(DASHER_LOCATION_TASK);
    }
    return;
  }

  await supabase.from('dasher_locations').upsert(
    {
      dasher_id: dasher.id,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      heading: position.coords.heading,
      speed: position.coords.speed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'dasher_id' }
  );
});
