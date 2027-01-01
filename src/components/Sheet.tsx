import React, { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, shadow } from '../theme';
import { Icon } from './Icon';

interface SheetProps {
  title?: ReactNode;
  titleTestID?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testID?: string;
  maxWidth?: number;
  /** Centered dialog on wide screens instead of a bottom sheet. */
  centerOnWide?: boolean;
  /** Full-height drawer docked to the right on wide screens (cart). */
  sideOnWide?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  headerRight?: ReactNode;
}

/**
 * In-tree sheet/dialog shell. Overlays are plain absolutely-positioned views
 * (not native Modals) so toasts and the confirm dialog can stack above them.
 */
export function Sheet({
  title,
  titleTestID,
  onClose,
  children,
  footer,
  testID,
  maxWidth = 560,
  centerOnWide,
  sideOnWide,
  contentStyle,
  headerRight,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isSide = !!sideOnWide && width >= 800;
  const isCenter = !!centerOnWide && width >= 640;

  let sheetStyle: ViewStyle;
  if (isSide) {
    sheetStyle = {
      width: Math.min(460, width),
      height,
      maxHeight: height,
      borderRadius: 0,
      borderTopLeftRadius: 26,
      borderBottomLeftRadius: 26,
      paddingTop: insets.top + 6,
    };
  } else if (isCenter) {
    sheetStyle = {
      width: '100%',
      maxWidth,
      maxHeight: height * 0.9,
      borderRadius: 24,
      paddingTop: 6,
    };
  } else {
    sheetStyle = {
      width: '100%',
      maxWidth: Math.min(maxWidth, width),
      maxHeight: height * 0.92,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingTop: 2,
    };
  }

  return (
    <View style={styles.root} testID={testID}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close dialog"
        testID={testID ? testID + '-backdrop' : undefined}
      />
      <KeyboardAvoidingView
        pointerEvents="box-none"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.wrap,
          isSide ? styles.wrapSide : isCenter ? styles.wrapCenter : styles.wrapBottom,
          {
            paddingTop: isSide ? 0 : insets.top + 10,
            paddingBottom: isSide ? 0 : isCenter ? insets.bottom + 16 : 0,
            paddingHorizontal: isSide ? 0 : isCenter ? 18 : width >= 640 ? 18 : 0,
          },
        ]}
      >
        <View style={[styles.sheet, sheetStyle, shadow]}>
          {!isSide ? (
            <View style={styles.grabberRow}>
              <View style={styles.grabber} />
            </View>
          ) : null}
          {title !== undefined ? (
            <View style={[styles.head, isSide && { paddingTop: insets.top + 14 }]}>
              <View style={{ flex: 1 }}>
                {typeof title === 'string' ? (
                  <Text testID={titleTestID} style={styles.title}>
                    {title}
                  </Text>
                ) : (
                  title
                )}
              </View>
              {headerRight}
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close"
                testID={testID ? testID + '-close' : undefined}
                hitSlop={6}
                style={styles.closeBtn}
              >
                <Icon name="close" size={18} color={C.ink2} />
              </Pressable>
            </View>
          ) : null}
          <View style={[styles.body, contentStyle]}>{children}</View>
          {footer ? (
            <View style={[styles.footer, { paddingBottom: isSide ? insets.bottom + 18 : Math.max(16, insets.bottom + 12) }]}>
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 100, elevation: 16 },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.overlay },
  wrap: { flex: 1 },
  wrapBottom: { justifyContent: 'flex-end', alignItems: 'center' },
  wrapCenter: { justifyContent: 'center', alignItems: 'center' },
  wrapSide: { justifyContent: 'flex-start', alignItems: 'flex-end' },
  sheet: { backgroundColor: C.white, overflow: 'hidden', flexShrink: 1 },
  grabberRow: { alignItems: 'center', paddingTop: 9, paddingBottom: 3 },
  grabber: { width: 40, height: 5, borderRadius: 999, backgroundColor: '#D8D8D8' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: { fontSize: 20, fontWeight: '900', letterSpacing: -0.3, color: C.ink },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: { flexShrink: 1, minHeight: 0 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.line2,
    backgroundColor: C.white,
  },
});
