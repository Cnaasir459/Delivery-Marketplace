import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';

/** Floating status toasts, rendered above sheets and dialogs. */
export function ToastHost() {
  const { toasts, overlay } = useApp();
  const insets = useSafeAreaInsets();
  if (!toasts.length) return null;
  return (
    <View
      pointerEvents="none"
      style={[styles.host, { bottom: insets.bottom + (overlay ? 92 : 22) }]}
    >
      {toasts.map((t) => (
        <View key={t.id} testID="toast" style={[styles.toast, t.type === 'error' && styles.error]}>
          <Icon name={t.type === 'error' ? 'info' : 'check-circle'} size={19} color={C.white} />
          <Text style={styles.text}>{t.message}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 400,
    elevation: 30,
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: C.ink,
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 14,
    maxWidth: 540,
    width: '100%',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  error: { backgroundColor: '#8E1309' },
  text: { color: C.white, fontWeight: '700', fontSize: 13.5, flex: 1, lineHeight: 19 },
});
