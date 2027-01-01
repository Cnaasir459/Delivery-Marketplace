import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useOrderStatus } from '../hooks/useOrderStatus';
import {
  MAP_END,
  MAP_H,
  MAP_ROADS,
  MAP_START,
  MAP_W,
  ROUTE_D,
  ROUTE_LENGTH,
  countdownLabel,
  courierFor,
  pointOnRoute,
  travelFor,
  type Order,
} from '../lib/tracking';
import { useApp } from '../store/AppContext';
import { C } from '../theme';
import { Icon } from './Icon';

function TrackMap({ order, index, done, travel }: { order: Order; index: number; done: boolean; travel: number }) {
  const pickup = order.mode === 'pickup';
  const pt = pointOnRoute(travel);
  const bob = done ? 0 : Math.sin(Date.now() / 280) * 1.6;
  const bgId = 'tgBg';

  return (
    <View
      style={styles.mapWrap}
      accessibilityRole="image"
      accessibilityLabel={
        'Stylised map showing your order travelling from ' +
        order.restaurantName +
        ' to ' +
        (pickup ? 'you' : 'your address')
      }
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <SvgLinearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#EAF3EE" />
            <Stop offset="1" stopColor="#F7F1E4" />
          </SvgLinearGradient>
        </Defs>
        <Rect x={0} y={0} width={MAP_W} height={MAP_H} fill={`url(#${bgId})`} />
        {/* Town blocks */}
        <G opacity={0.6} fill="#DCE8DF">
          <Rect x={24} y={22} width={96} height={58} rx={8} />
          <Rect x={148} y={22} width={70} height={40} rx={8} />
          <Rect x={250} y={18} width={120} height={50} rx={8} />
          <Rect x={420} y={26} width={80} height={44} rx={8} />
          <Rect x={520} y={20} width={58} height={52} rx={8} />
          <Rect x={30} y={150} width={86} height={72} rx={8} />
          <Rect x={160} y={160} width={104} height={64} rx={8} />
          <Rect x={330} y={150} width={86} height={70} rx={8} />
          <Rect x={480} y={146} width={96} height={78} rx={8} />
        </G>
        {/* Roads */}
        <G fill="none" stroke="#FFFFFF" strokeWidth={15} strokeLinecap="round">
          <Path d={MAP_ROADS.main} />
          <Path d={MAP_ROADS.cross[0]} />
          <Path d={MAP_ROADS.cross[1]} />
        </G>
        <G fill="none" stroke="#F3DDB0" strokeWidth={10} strokeLinecap="round">
          <Path d={MAP_ROADS.main} />
        </G>
        <G fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.9}>
          <Path d={MAP_ROADS.main} strokeDasharray="2 16" />
        </G>
        {/* Route */}
        <Path d={ROUTE_D} fill="none" stroke={C.red} strokeWidth={4} strokeLinecap="round" strokeDasharray="2 10" opacity={0.6} />
        <Path
          d={ROUTE_D}
          fill="none"
          stroke={C.red}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={`${ROUTE_LENGTH} ${ROUTE_LENGTH}`}
          strokeDashoffset={ROUTE_LENGTH * (1 - travel)}
        />
        {/* Start pin: restaurant */}
        <G transform={`translate(${MAP_START.x},${MAP_START.y})`}>
          <Circle r={19} fill="#fff" />
          <Circle r={15} fill={C.ink} />
          <SvgText x={0} y={5} fontSize={15} textAnchor="middle">
            🍽️
          </SvgText>
        </G>
        {/* End pin: customer / pickup point */}
        <G transform={`translate(${MAP_END.x},${MAP_END.y})`}>
          <Circle r={20} fill="#fff" />
          <Circle r={17} fill={C.red} />
          <SvgText x={0} y={5} fontSize={15} textAnchor="middle">
            {pickup ? '🧍' : '🏠'}
          </SvgText>
        </G>
        {/* Courier marker */}
        {!done ? (
          <G transform={`translate(${pt.x.toFixed(1)},${(pt.y + bob).toFixed(1)})`}>
            <Circle r={20} fill={C.red} stroke="#fff" strokeWidth={3.5} />
            <SvgText x={0} y={6} fontSize={19} textAnchor="middle">
              🛵
            </SvgText>
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

export function TrackingPanel({ order }: { order: Order }) {
  const { toast } = useApp();
  const info = useOrderStatus(order);
  if (!order.tracking || !info) return null;

  const pickup = order.mode === 'pickup';
  const cur = info.stages[info.index];
  const title = info.done ? (pickup ? 'Order picked up — enjoy!' : 'Delivered — enjoy your meal!') : cur.label;
  const eta = countdownLabel(info.remaining, pickup, info.done);
  const travel = travelFor(info);
  const courier = courierFor(order);
  const showCourier = !pickup && (info.index >= 2 || info.done);

  const contact = (kind: 'call' | 'message') => {
    toast(
      kind === 'call'
        ? 'Demo only — calling your Dasher is not available in this clone.'
        : 'Demo only — messaging your Dasher is not available in this clone.'
    );
  };

  return (
    <View style={styles.card} testID="track-card">
      <View style={styles.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.eyebrowRow}>
            <View style={styles.liveDot} />
            <Text style={styles.eyebrow}>LIVE ORDER TRACKING</Text>
          </View>
          <Text style={styles.title} testID="track-title">
            {title}
          </Text>
          <Text style={styles.desc} testID="track-desc">
            {cur.desc}
          </Text>
        </View>
        <View style={styles.etaBox}>
          <Text style={styles.etaMain} testID="track-eta">
            {eta}
          </Text>
          <Text style={styles.etaSmall}>Demo timeline · accelerated</Text>
        </View>
      </View>

      <TrackMap order={order} index={info.index} done={info.done} travel={travel} />

      {showCourier ? (
        <View style={styles.courier} testID="track-courier">
          <View style={styles.courierAvatar}>
            <Text style={styles.courierAvatarText}>{courier.initial}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.courierName}>{courier.name}</Text>
            <Text style={styles.courierMeta} numberOfLines={1}>
              {courier.vehicle} · ★ {courier.rating} · {courier.trips} deliveries
            </Text>
          </View>
          <Pressable
            onPress={() => contact('call')}
            accessibilityRole="button"
            accessibilityLabel="Call your Dasher"
            style={styles.courierBtn}
            testID="courier-call"
          >
            <Icon name="phone-call" size={18} color={C.ink} />
          </Pressable>
          <Pressable
            onPress={() => contact('message')}
            accessibilityRole="button"
            accessibilityLabel="Message your Dasher"
            style={styles.courierBtn}
            testID="courier-message"
          >
            <Icon name="chat" size={18} color={C.ink} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.steps} accessibilityLabel="Order progress">
        {info.stages.map((s, i) => {
          const stepDone = i < info.index || info.done;
          const current = i === info.index && !info.done;
          return (
            <View key={s.key} style={styles.step} testID={'track-step-' + i}>
              <View style={[styles.stepDot, stepDone && styles.stepDotDone, current && styles.stepDotCurrent]}>
                {stepDone ? (
                  <Icon name="check" size={13} color={C.white} />
                ) : (
                  <Text style={[styles.stepNum, current && { color: C.red }]}>{i + 1}</Text>
                )}
              </View>
              <Text style={[styles.stepLabel, (stepDone || current) && { color: C.ink, fontWeight: '800' }]}>{s.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 20,
    backgroundColor: C.white,
    padding: 16,
    marginTop: 18,
    textAlign: 'left',
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.red },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.9, color: C.redInk },
  title: { fontSize: 21, fontWeight: '900', letterSpacing: -0.3, color: C.ink, marginTop: 6, lineHeight: 26 },
  desc: { fontSize: 13.5, color: C.muted, marginTop: 4, lineHeight: 19 },
  etaBox: { alignItems: 'flex-end', flexShrink: 0 },
  etaMain: { fontSize: 20, fontWeight: '900', color: C.ink, letterSpacing: -0.3 },
  etaSmall: { fontSize: 10.5, color: C.muted, fontWeight: '600', marginTop: 2 },
  mapWrap: {
    height: 200,
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 14,
    backgroundColor: '#EAF3EE',
  },
  courier: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.bgSoft,
    borderRadius: 14,
    padding: 10,
    marginTop: 12,
  },
  courierAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courierAvatarText: { color: C.white, fontWeight: '900', fontSize: 16 },
  courierName: { fontSize: 14.5, fontWeight: '800', color: C.ink },
  courierMeta: { fontSize: 12, color: C.muted, marginTop: 2, fontWeight: '600' },
  courierBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: C.line2,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 9,
    backgroundColor: C.white,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: C.red },
  stepDotCurrent: { backgroundColor: C.red50, borderWidth: 2, borderColor: C.red },
  stepNum: { fontSize: 11, fontWeight: '800', color: C.muted },
  stepLabel: { fontSize: 12.5, fontWeight: '600', color: C.muted },
});
