import React, { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useApp } from '../store/AppContext';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function PushRegistration() {
  const { user, toast } = useApp();
  const pushReady = useRef(false);
  const projectSetupNoticeShown = useRef(false);

  useEffect(() => {
    if (!user?.id || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return;
    let cancelled = false;
    pushReady.current = false;

    const register = async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#E23B35',
          });
        }

        let permission = await Notifications.getPermissionsAsync();
        if (permission.status !== 'granted' && permission.canAskAgain) {
          permission = await Notifications.requestPermissionsAsync();
        }
        if (permission.status !== 'granted') return;

        const projectId =
          Constants.easConfig?.projectId ||
          Constants.expoConfig?.extra?.eas?.projectId ||
          process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
        if (!projectId) {
          console.warn('Push token registration needs a real EAS project ID. Foreground realtime notifications remain enabled.');
          if (user.role === 'dasher' && !projectSetupNoticeShown.current) {
            projectSetupNoticeShown.current = true;
            toast('Live delivery offers work while SomaliDash is open. Background push alerts need EAS project setup.', 'error');
          }
          return;
        }

        const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
        if (cancelled || !token) return;

        const { error } = await supabase.rpc('register_push_device_token', {
          p_expo_push_token: token,
          p_platform: Platform.OS,
        });
        if (error) {
          pushReady.current = false;
          console.warn('Push token registration failed:', error.message);
        } else {
          pushReady.current = true;
        }
      } catch (error) {
        console.warn('Push notification registration failed:', error);
      }
    };

    void register();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void register();
    });
    return () => {
      cancelled = true;
      appState.remove();
    };
  }, [user?.id, user?.role, toast]);

  // If remote push is not configured on this build yet, still surface new
  // notifications immediately while the app is open.
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase.channel('user-notifications-' + user.id)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: 'user_id=eq.' + user.id,
      }, (payload) => {
        if (pushReady.current || AppState.currentState !== 'active') return;
        const row = payload.new as { title?: string; body?: string; data?: Record<string, unknown> };
        if (!row.title || !row.body) return;
        void Notifications.scheduleNotificationAsync({
          content: { title: row.title, body: row.body, data: row.data || {}, sound: 'default' },
          trigger: null,
        });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      if (typeof data?.url === 'string') {
        router.push(data.url as never);
      } else if (typeof data?.order_id === 'string') {
        router.push({ pathname: '/(customer)/order/[id]' as never, params: { id: data.order_id } });
      } else if (typeof data?.delivery_id === 'string') {
        router.push('/(dasher)/deliveries' as never);
      }
    });

    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) {
      const data = lastResponse.notification.request.content.data as Record<string, unknown>;
      if (typeof data?.url === 'string') router.push(data.url as never);
    }

    return () => subscription.remove();
  }, []);

  return null;
}
