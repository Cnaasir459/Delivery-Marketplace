import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { Provider } from '../../data/types';
import { money } from '../../lib/format';
import { DEMO_PIN, type PaymentState } from '../../lib/payment';
import { maskPhone } from '../../lib/phone';
import { C } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';

interface Props {
  payment: PaymentState;
  provider: Provider;
  total: number;
  restaurantName: string;
  onTrigger: () => void;
  onKey: (digit: string) => void;
  onDelete: () => void;
  onSubmit: () => void;
  onDecline: () => void;
  onRetry: () => void;
  onChangeNumber: () => void;
}

const TITLES: Record<string, string> = {
  idle: 'Authorize payment',
  prompt: 'Approve on your phone',
  verifying: 'Verifying payment',
  verified: 'Payment verified',
  failed: 'Payment not completed',
};

function Spinner({ size = 46 }: { size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 750, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const bw = size >= 30 ? 4 : 2;
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: bw,
        borderColor: size >= 30 ? '#e1e3e8' : 'rgba(0,0,0,.14)',
        borderTopColor: size >= 30 ? C.red : C.ink,
        transform: [{ rotate }],
      }}
    />
  );
}

function PinDots({ len }: { len: number }) {
  return (
    <View
      style={styles.pinDots}
      accessibilityRole="text"
      accessibilityLabel={len + ' of 4 digits entered'}
      testID="pin-dots"
    >
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={[styles.pinDot, i < len && styles.pinDotFilled]} />
      ))}
    </View>
  );
}

/** Step 3: simulated mobile-money handset (prompt → PIN → verifying → verified / failed). */
export function AuthorizeStep({
  payment: p,
  provider: prov,
  total,
  restaurantName,
  onTrigger,
  onKey,
  onDelete,
  onSubmit,
  onDecline,
  onRetry,
  onChangeNumber,
}: Props) {
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const phase = p.phase || 'idle';
  const pinLen = (p.pin || '').length;
  const masked = maskPhone(p.phone);
  const title = TITLES[phase] || TITLES.idle;

  // Tactile feedback on phase changes (no-op on web where unsupported).
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (prevPhase.current === phase) return;
    prevPhase.current = phase;
    const fire = (kind: 'success' | 'warning' | 'error') => {
      const fn =
        kind === 'success'
          ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
          : kind === 'warning'
            ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
            : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      void fn.catch(() => {});
    };
    if (phase === 'verified') fire('success');
    else if (phase === 'failed') fire(p.reason === 'declined' ? 'warning' : 'error');
  }, [phase, p.reason]);

  let screen: React.ReactNode = null;

  if (phase === 'idle') {
    screen = (
      <View style={styles.state}>
        <LinearGradient colors={[prov.color, prov.color2]} style={styles.appMark}>
          <Text style={styles.appMarkText}>{prov.mark}</Text>
        </LinearGradient>
        <Text style={styles.stateTitle}>
          {prov.name} · {money(total)}
        </Text>
        <Text style={styles.stateText}>
          Tap <Text style={styles.b}>Send payment request</Text> and we'll trigger a {prov.name} prompt for +252 {masked}{' '}
          through {prov.ussd}.
        </Text>
        <Text style={styles.next}>Waiting to send…</Text>
      </View>
    );
  } else if (phase === 'prompt') {
    const keys: (string | 'del' | 'ok')[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
    screen = (
      <View style={{ flex: 1 }}>
        <LinearGradient colors={[prov.color, prov.color2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.ussdBar}>
          <View style={styles.ussdLogo}>
            <Text style={styles.ussdLogoText}>{prov.mark}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.ussdName} numberOfLines={1}>
              {prov.name}
            </Text>
            <Text style={styles.ussdSub} numberOfLines={1}>
              {prov.network} · {prov.ussd}
            </Text>
          </View>
          <Icon name="lock" size={16} color="#fff" />
        </LinearGradient>
        <View style={styles.ussdBody}>
          <View style={[styles.bubble, { backgroundColor: prov.accent }]}>
            <Text style={[styles.bubbleKicker, { color: prov.color }]}>Payment request</Text>
            <Text style={styles.bubblePay}>
              Pay <Text style={styles.bubbleStrong}>{money(total)}</Text> to <Text style={styles.bubbleStrong}>SomaliDash</Text>
            </Text>
            <Text style={styles.bubbleMeta}>
              Merchant {prov.merchant} · Ref {p.txnRef}
              {'\n'}From +252 {masked}
            </Text>
          </View>
          <Text style={styles.pinLabel}>Enter your 4-digit {prov.name} PIN</Text>
          <PinDots len={pinLen} />
          <View style={styles.keypad}>
            {keys.map((k) => {
              if (k === 'del') {
                return (
                  <Pressable
                    key="del"
                    testID="pin-del"
                    accessibilityRole="button"
                    accessibilityLabel="Delete last digit"
                    disabled={pinLen === 0}
                    onPress={onDelete}
                    style={({ pressed }) => [styles.key, styles.keyFn, pinLen === 0 && { opacity: 0.38 }, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={styles.keyFnText}>⌫</Text>
                  </Pressable>
                );
              }
              if (k === 'ok') {
                return (
                  <Pressable
                    key="ok"
                    testID="pin-submit"
                    accessibilityRole="button"
                    accessibilityLabel="Confirm PIN"
                    disabled={pinLen < 4}
                    onPress={onSubmit}
                    style={({ pressed }) => [
                      styles.key,
                      { backgroundColor: prov.color },
                      pinLen < 4 && { opacity: 0.38 },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Icon name="check" size={19} color={C.white} />
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={k}
                  testID={'pin-key-' + k}
                  accessibilityRole="button"
                  accessibilityLabel={'Digit ' + k}
                  onPress={() => onKey(k)}
                  style={({ pressed }) => [styles.key, pressed && { backgroundColor: '#e4e6ec' }]}
                >
                  <Text style={styles.keyText}>{k}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable testID="pin-decline" accessibilityRole="button" onPress={onDecline} hitSlop={6} style={styles.decline}>
            <Text style={styles.declineText}>Decline on phone</Text>
          </Pressable>
        </View>
      </View>
    );
  } else if (phase === 'verifying') {
    screen = (
      <View style={styles.state}>
        <View style={{ marginBottom: 6 }}>
          <Spinner size={46} />
        </View>
        <Text style={styles.stateTitle}>Verifying payment…</Text>
        <Text style={styles.stateText}>
          Waiting for {prov.network} to confirm ref {p.txnRef}. Please keep this page open.
        </Text>
        <Text style={styles.next}>Talking to {prov.name}…</Text>
      </View>
    );
  } else if (phase === 'verified') {
    screen = (
      <View style={styles.state} testID="pay-verified">
        <View style={styles.bigCheck}>
          <Icon name="check" size={34} color="#0B8A45" />
        </View>
        <Text style={styles.stateTitle}>Payment verified</Text>
        <Text style={styles.stateText}>
          {money(total)} paid via {prov.name}
          {'\n'}Ref {p.txnRef}
        </Text>
        <View style={[styles.nextRow, { marginTop: 8 }]}>
          <Spinner size={14} />
          <Text style={styles.next}>Confirming your order…</Text>
        </View>
      </View>
    );
  } else {
    const msg =
      p.reason === 'declined'
        ? 'You declined the payment request on your phone. No money was moved.'
        : p.reason === 'locked'
          ? 'Too many incorrect PIN attempts, so we cancelled this request to keep your wallet safe.'
          : "That PIN doesn't match. You have " + p.attempts + ' ' + (p.attempts === 1 ? 'attempt' : 'attempts') + ' left.';
    const failTitle = p.reason === 'declined' ? 'Payment declined' : p.reason === 'locked' ? 'Request cancelled' : 'Incorrect PIN';
    const canRetry = p.attempts > 0 && p.reason !== 'locked';
    screen = (
      <View style={styles.state} testID="pay-failed">
        <View style={styles.bigX}>
          <Icon name="close" size={28} color="#C5221F" />
        </View>
        <Text style={styles.stateTitle} testID="pay-fail-title">
          {failTitle}
        </Text>
        <Text style={styles.stateText} testID="pay-fail-msg">
          {msg}
        </Text>
        <View style={styles.failActions}>
          {canRetry ? (
            <Button testID="pay-retry" label="Try again" icon="phone" onPress={onRetry} full />
          ) : null}
          <Button
            testID="pay-change-number"
            label={canRetry ? 'Change number' : 'Choose another number'}
            variant="outline"
            onPress={onChangeNumber}
            full
          />
        </View>
      </View>
    );
  }

  const timeline = [
    { label: 'Payment request sent', at: p.timeline.requestedAt },
    { label: 'PIN confirmed on phone', at: p.timeline.authorizedAt },
    { label: 'Payment verified', at: p.timeline.verifiedAt },
  ];

  return (
    <View>
      <Text style={styles.title} testID="co-title">
        {title}
      </Text>
      <Text style={styles.sub}>
        We send a payment request for <Text style={styles.b}>{money(total)}</Text> via <Text style={styles.b}>{prov.name}</Text>{' '}
        to <Text style={styles.b}>+252 {masked}</Text>. Approve it on your phone to place your order at {restaurantName}.
      </Text>

      {phase === 'idle' ? (
        <View style={styles.cta}>
          <Button testID="pay-trigger" label="Send payment request" icon="phone" size="lg" full onPress={onTrigger} />
          <View style={styles.note}>
            <Icon name="info" size={17} color={C.muted} />
            <Text style={styles.noteText}>
              This is a simulation: no USSD session is started and no real phone is contacted. The prompt appears on the
              handset beside this panel.
            </Text>
          </View>
        </View>
      ) : phase === 'prompt' ? (
        <View style={styles.cta}>
          <View style={styles.ready}>
            <Icon name="phone" size={22} color="#0B6B3A" />
            <View style={{ flex: 1 }}>
              <Text style={styles.readyTitle} testID="pay-ready-title">
                Request sent to +252 {masked}
              </Text>
              <Text style={styles.readyText}>
                {prov.name} · {prov.ussd} · Ref {p.txnRef} · demo PIN <Text style={styles.readyStrong}>{DEMO_PIN}</Text> ·{' '}
                {p.attempts} {p.attempts === 1 ? 'attempt' : 'attempts'} left
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      <View style={[styles.authGrid, wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: 22 } : { gap: 16 }]}>
        <View style={[styles.handset, wide ? { width: 300 } : { width: '100%', maxWidth: 320, alignSelf: 'center' }]}>
          <View style={styles.handsetTop}>
            <Text style={styles.handsetTime}>10:42</Text>
            <View style={styles.handsetStatus}>
              <View style={[styles.sigBar, { height: 4 }]} />
              <View style={[styles.sigBar, { height: 6 }]} />
              <View style={[styles.sigBar, { height: 8 }]} />
              <Text style={styles.fourG}>4G</Text>
              <View style={styles.batt}>
                <View style={styles.battFill} />
              </View>
            </View>
          </View>
          <View style={styles.handsetScreen}>{screen}</View>
          <View style={styles.handsetBottom}>
            <View style={styles.homeBar} />
          </View>
        </View>

        <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
          <View style={styles.summary} testID="auth-summary">
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Paying</Text>
              <Text style={styles.sumVal}>{money(total)}</Text>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Provider</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={[styles.payDot, { backgroundColor: prov.color }]} />
                <Text style={styles.sumVal}>{prov.name}</Text>
              </View>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>From</Text>
              <Text style={styles.sumVal}>+252 {masked}</Text>
            </View>
            {p.txnRef ? (
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Request ref</Text>
                <Text style={styles.sumVal}>{p.txnRef}</Text>
              </View>
            ) : null}
            <View style={[styles.sumRow, styles.sumTotal]}>
              <Text style={[styles.sumLabel, { color: C.ink, fontWeight: '800' }]}>Order total</Text>
              <Text style={[styles.sumVal, { fontSize: 17, fontWeight: '900' }]}>{money(total)}</Text>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            {timeline.map((r, i) => {
              const done = !!r.at;
              return (
                <View key={r.label} style={styles.tlRow} testID={'auth-tl-' + i}>
                  <View style={[styles.tlDot, done && { backgroundColor: '#E9F7EE', borderColor: '#CDEBD8' }]}>
                    {done ? <Icon name="check" size={12} color="#0B8A45" /> : <Text style={styles.tlDotText}>{i + 1}</Text>}
                  </View>
                  <Text style={[styles.tlLabel, done && { color: C.ink }]}>{r.label}</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.demoNote}>
            <Icon name="shield" size={17} color={C.muted} />
            <Text style={styles.demoNoteText}>
              Demo wallet: {prov.name} by {prov.network}. Requests, PINs and verification are simulated in your browser —
              nothing leaves this page.
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 25, fontWeight: '900', letterSpacing: -0.5, color: C.ink, lineHeight: 31 },
  sub: { fontSize: 14, color: C.muted, lineHeight: 21, marginTop: 6 },
  b: { fontWeight: '800', color: '#333' },
  cta: { gap: 10, marginTop: 14, marginBottom: 16 },
  note: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: C.bgSoft,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  noteText: { flex: 1, fontSize: 12.5, color: '#555', lineHeight: 19 },
  ready: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EEF8F0',
    borderWidth: 1,
    borderColor: '#CDEBD8',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 13,
  },
  readyTitle: { fontSize: 13.5, fontWeight: '800', color: '#0B6B3A' },
  readyText: { fontSize: 12, fontWeight: '600', color: '#3c6b52', lineHeight: 17, marginTop: 2 },
  readyStrong: { color: '#0B6B3A', fontWeight: '800' },
  authGrid: {},
  handset: {
    backgroundColor: '#17181c',
    borderRadius: 38,
    padding: 10,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  handsetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 7,
  },
  handsetTime: { fontSize: 11.5, fontWeight: '800', color: '#e9e9e9' },
  handsetStatus: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  sigBar: { width: 3, backgroundColor: '#fff', borderRadius: 1 },
  fourG: { fontSize: 9.5, fontWeight: '800', color: '#fff', marginLeft: 3, marginRight: 4 },
  batt: { width: 19, height: 10, borderWidth: 1.5, borderColor: '#fff', borderRadius: 3, overflow: 'hidden', marginLeft: 2 },
  battFill: { width: '72%', height: '100%', backgroundColor: '#5EE08F' },
  handsetScreen: {
    backgroundColor: '#f4f5f7',
    borderRadius: 28,
    minHeight: 430,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  handsetBottom: { height: 18, alignItems: 'center', justifyContent: 'center' },
  homeBar: { width: 86, height: 4, borderRadius: 999, backgroundColor: '#3b3d45' },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 8, paddingVertical: 26, paddingHorizontal: 20 },
  stateTitle: { fontSize: 17, fontWeight: '900', letterSpacing: -0.2, color: C.ink, textAlign: 'center' },
  stateText: { fontSize: 13, color: '#555', lineHeight: 20, textAlign: 'center' },
  next: { fontSize: 12, fontWeight: '700', color: C.muted, textAlign: 'center' },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  appMark: { width: 56, height: 56, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  appMarkText: { color: C.white, fontWeight: '900', fontSize: 27 },
  bigCheck: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#E9F7EE', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  bigX: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#FDECEA', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  failActions: { width: '100%', gap: 8, marginTop: 8 },
  ussdBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12 },
  ussdLogo: { width: 30, height: 30, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  ussdLogoText: { color: C.white, fontWeight: '900', fontSize: 15 },
  ussdName: { color: C.white, fontSize: 13.5, fontWeight: '800' },
  ussdSub: { color: 'rgba(255,255,255,0.88)', fontSize: 10.5, fontWeight: '600' },
  ussdBody: { padding: 12, flex: 1 },
  bubble: { borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  bubbleKicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase' },
  bubblePay: { fontSize: 16, fontWeight: '700', color: C.ink, marginTop: 2, marginBottom: 4 },
  bubbleStrong: { fontWeight: '900' },
  bubbleMeta: { fontSize: 11, color: '#666', lineHeight: 16.5 },
  pinLabel: { fontSize: 12, fontWeight: '800', marginTop: 12, marginBottom: 7, textAlign: 'center', color: '#333' },
  pinDots: { flexDirection: 'row', justifyContent: 'center', gap: 13, marginBottom: 12 },
  pinDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#b7bac2' },
  pinDotFilled: { backgroundColor: C.ink, borderColor: C.ink },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  key: {
    width: '31.3%',
    flexGrow: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#eff0f4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { fontWeight: '800', fontSize: 18, color: C.ink },
  keyFn: { backgroundColor: '#e6e8ee' },
  keyFnText: { fontWeight: '800', fontSize: 17, color: C.ink },
  decline: { marginTop: 10, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center' },
  declineText: { color: '#C5221F', fontWeight: '800', fontSize: 12.5 },
  summary: { borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, gap: 7 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  sumLabel: { fontSize: 13, color: '#555' },
  sumVal: { color: C.ink, fontWeight: '800', fontSize: 13, textAlign: 'right', flexShrink: 1 },
  sumTotal: { borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 8, marginTop: 2 },
  payDot: { width: 9, height: 9, borderRadius: 5 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tlDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.white,
  },
  tlDotText: { fontSize: 11, fontWeight: '800', color: C.muted },
  tlLabel: { fontSize: 13, color: C.muted, fontWeight: '600' },
  demoNote: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: C.bgSoft,
    borderRadius: 12,
    padding: 11,
  },
  demoNoteText: { flex: 1, fontSize: 12, color: C.muted, lineHeight: 18 },
});
