import React, { useEffect } from 'react';
import { BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../store/AppContext';
import { C, shadow } from '../theme';
import { Button } from './Button';
import { CartSheet } from './CartSheet';
import { ItemModal } from './ItemModal';
import { LocationSheet } from './LocationSheet';
import { Sheet } from './Sheet';

function ConfirmDialog() {
  const { confirm, resolveConfirm } = useApp();
  if (!confirm) return null;
  return (
    <Sheet testID="confirm-dialog" title={confirm.title} titleTestID="confirm-title" onClose={() => resolveConfirm(false)} maxWidth={430} centerOnWide>
      <View style={styles.confirmBody}>
        <Text style={styles.confirmText}>{confirm.message}</Text>
        <View style={styles.confirmActions}>
          <Button
            testID="confirm-cancel"
            label={confirm.cancelLabel}
            variant="outline"
            onPress={() => resolveConfirm(false)}
            style={{ flex: 1 }}
          />
          <Button
            testID="confirm-yes"
            label={confirm.confirmLabel}
            onPress={() => resolveConfirm(true)}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Sheet>
  );
}

/** Sheets, item customizer, confirm dialog and their shared back/escape handling. */
export function GlobalOverlays() {
  const { overlay, confirm, closeOverlay, resolveConfirm } = useApp();
  const open = !!overlay || !!confirm;

  useEffect(() => {
    if (!open) return;
    const onBack = () => {
      if (confirm) resolveConfirm(false);
      else closeOverlay();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    let onKey: ((e: KeyboardEvent) => void) | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onBack();
        }
      };
      window.addEventListener('keydown', onKey);
    }
    return () => {
      sub.remove();
      if (onKey) window.removeEventListener('keydown', onKey);
    };
  }, [open, confirm, closeOverlay, resolveConfirm]);

  return (
    <>
      {overlay?.type === 'location' ? <LocationSheet /> : null}
      {overlay?.type === 'cart' ? <CartSheet /> : null}
      {overlay?.type === 'item' ? <ItemModal /> : null}
      {confirm ? (
        <View pointerEvents="box-none" style={styles.confirmLayer}>
          <ConfirmDialog />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  confirmLayer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 220, elevation: 28 },
  confirmBody: { paddingHorizontal: 20, paddingTop: 2, paddingBottom: 20 },
  confirmText: { fontSize: 14.5, color: '#4A4A4A', lineHeight: 22, marginBottom: 16 },
  confirmActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
});
