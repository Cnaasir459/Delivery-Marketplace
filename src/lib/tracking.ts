import { clamp, hashString } from './format';
import type { Selection } from './totals';

/* ------------------------------- Order model ------------------------------- */

export interface OrderItem {
  key: string;
  itemId: string;
  name: string;
  emoji: string;
  qty: number;
  unitPrice: number;
  selections: Selection[];
  note: string;
}

export interface OrderTotals {
  subtotal: number;
  offerLabel: string;
  offerDisc: number;
  promoCode: string;
  promoDisc: number;
  deliveryFee: number;
  deliveryDisc: number;
  deliveryFree: boolean;
  serviceFee: number;
  tax: number;
  tip: number;
  total: number;
}

export interface OrderDetails {
  name: string;
  phone: string;
  address: string;
  apt: string;
  city: string;
  state: string;
  zip: string;
  instructions: string;
  dropoff: 'hand' | 'leave';
}

export interface OrderPayment {
  provider: string;
  providerName: string;
  network: string;
  method: 'mobile_money';
  phoneMasked: string;
  txnRef: string;
  amount: number;
  status: 'paid';
  label: string;
  timeline: { requestedAt: string; authorizedAt: string; verifiedAt: string; confirmedAt: string };
}

export interface Order {
  id: string;
  createdAt: string;
  status: 'confirmed';
  restaurantId: string;
  restaurantName: string;
  restaurantAddress: string;
  mode: 'delivery' | 'pickup';
  items: OrderItem[];
  itemsSummary: string;
  totals: OrderTotals;
  details: OrderDetails;
  payment: OrderPayment;
  etaMin: number;
  etaMax: number;
  tracking: { startedAt: string; duration: number } | null;
  addressLine: string;
}

/* ------------------------------ Live tracking ------------------------------ */

export interface TrackStage {
  key: string;
  label: string;
  desc: string;
  at: number;
}

/** Demo timeline in seconds from order confirmation (deliberately accelerated). */
export const TRACK_STAGES: { delivery: TrackStage[]; pickup: TrackStage[] } = {
  delivery: [
    { key: 'confirmed', label: 'Order confirmed', desc: 'We sent your order to the restaurant.', at: 0 },
    { key: 'preparing', label: 'Preparing your food', desc: 'The kitchen is cooking your order fresh.', at: 6 },
    { key: 'on-the-way', label: 'Dasher on the way', desc: 'Your Dasher picked up the order and is heading to you.', at: 16 },
    { key: 'nearby', label: 'Almost there', desc: 'Your Dasher is a few streets away.', at: 38 },
    { key: 'delivered', label: 'Delivered', desc: 'Your order has arrived. Enjoy your meal!', at: 62 },
  ],
  pickup: [
    { key: 'confirmed', label: 'Order confirmed', desc: 'We sent your order to the restaurant.', at: 0 },
    { key: 'preparing', label: 'Preparing your order', desc: 'The kitchen is cooking your order fresh.', at: 6 },
    { key: 'ready', label: 'Ready for pickup', desc: 'Your order is waiting for you at the counter.', at: 20 },
    { key: 'completed', label: 'Picked up', desc: 'Enjoy your meal!', at: 38 },
  ],
};

export function stagesFor(order: Pick<Order, 'mode'>): TrackStage[] {
  return order && order.mode === 'pickup' ? TRACK_STAGES.pickup : TRACK_STAGES.delivery;
}

export interface OrderStatusInfo {
  stages: TrackStage[];
  index: number;
  elapsed: number;
  total: number;
  remaining: number;
  progress: number;
  done: boolean;
}

export function orderStatusInfo(order: Order, now: number = Date.now()): OrderStatusInfo {
  const st = stagesFor(order);
  const startedAt = (order.tracking && order.tracking.startedAt) || order.createdAt;
  let start = new Date(startedAt).getTime();
  if (isNaN(start)) start = now;
  const total = st[st.length - 1].at || 60;
  const elapsed = clamp((now - start) / 1000, 0, total);
  let idx = 0;
  for (let i = 0; i < st.length; i++) if (elapsed >= st[i].at) idx = i;
  return {
    stages: st,
    index: idx,
    elapsed,
    total,
    remaining: Math.max(0, Math.ceil(total - elapsed)),
    progress: total ? elapsed / total : 1,
    done: idx === st.length - 1,
  };
}

export function countdownLabel(remaining: number, pickup: boolean, done: boolean): string {
  if (done) return pickup ? 'Completed' : 'Delivered';
  const m = Math.floor(remaining / 60);
  const s = remaining % 60;
  return (pickup ? 'Ready in ' : 'Arriving in ') + m + ':' + String(s).padStart(2, '0');
}

export interface Courier {
  name: string;
  vehicle: string;
  rating: string;
  initial: string;
  trips: number;
}

export function courierFor(order: Order): Courier {
  const names = ['Abdirahman', 'Hodan', 'Mohamed', 'Sagal', 'Yusuf', 'Ayaan', 'Farah', 'Ifrah', 'Liban', 'Nimco'];
  const vehicles = ['Motorbike · Honda', 'Bajaj (tuk-tuk)', 'Toyota Vitz · silver', 'Motorbike · TVS'];
  const h = hashString(String(order.restaurantId || 'x'));
  const first = names[h % names.length];
  return {
    name: first + ' ' + ['A.', 'H.', 'M.', 'I.', 'Y.'][Math.floor(h / 8) % 5],
    vehicle: vehicles[Math.floor(h / 32) % vehicles.length],
    rating: (4.7 + (Math.floor(h / 128) % 3) / 10).toFixed(1),
    initial: first.charAt(0),
    trips: 400 + (h % 2400),
  };
}

/* ------------------------------ Map + route -------------------------------- */

export const MAP_W = 600;
export const MAP_H = 250;
export const MAP_START = { x: 70, y: 192 };
export const MAP_END = { x: 542, y: 70 };

export interface Pt {
  x: number;
  y: number;
}

type Cubic = [Pt, Pt, Pt, Pt];

/** Explicit cubic Béziers for the courier route (restaurant → customer). */
const SEGMENTS: Cubic[] = [
  [{ x: 70, y: 192 }, { x: 118, y: 192 }, { x: 122, y: 134 }, { x: 178, y: 130 }],
  [{ x: 178, y: 130 }, { x: 234, y: 126 }, { x: 270, y: 110 }, { x: 320, y: 104 }],
  [{ x: 320, y: 104 }, { x: 370, y: 98 }, { x: 402, y: 72 }, { x: 462, y: 72 }],
  [{ x: 462, y: 72 }, { x: 505, y: 72 }, { x: 520, y: 68 }, { x: 542, y: 70 }],
];

export const ROUTE_D =
  'M70 192 C118 192 122 134 178 130 C234 126 270 110 320 104 C370 98 402 72 462 72 C505 72 520 68 542 70';

const MAIN_ROAD_TAN = 'M-10 132 C110 132 150 108 250 108 S400 70 470 70 S560 62 620 62';
const ROAD_1 = 'M118 -10 C118 70 150 130 150 260';
const ROAD_2 = 'M400 -10 C400 60 430 130 430 260';
export const MAP_ROADS = { main: MAIN_ROAD_TAN, cross: [ROAD_1, ROAD_2] as const };

function cubicPoint(seg: Cubic, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * seg[0].x + b * seg[1].x + c * seg[2].x + d * seg[3].x,
    y: a * seg[0].y + b * seg[1].y + c * seg[2].y + d * seg[3].y,
  };
}

const SAMPLES = 40;
const SEG_LENS = SEGMENTS.map((seg) => {
  let len = 0;
  let prev = cubicPoint(seg, 0);
  for (let i = 1; i <= SAMPLES; i++) {
    const p = cubicPoint(seg, i / SAMPLES);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
});
const CUM: number[] = [];
SEG_LENS.reduce((acc, l, i) => {
  CUM[i] = acc + l;
  return CUM[i];
}, 0);
export const ROUTE_LENGTH = CUM[CUM.length - 1];

/** Point along the route for progress t in [0, 1] (by arc length). */
export function pointOnRoute(t: number): Pt {
  const target = clamp(t, 0, 1) * ROUTE_LENGTH;
  let segIdx = SEGMENTS.length - 1;
  for (let i = 0; i < SEG_LENS.length; i++) {
    if (target <= CUM[i]) {
      segIdx = i;
      break;
    }
  }
  const prevCum = segIdx === 0 ? 0 : CUM[segIdx - 1];
  const local = SEG_LENS[segIdx] ? (target - prevCum) / SEG_LENS[segIdx] : 1;
  return cubicPoint(SEGMENTS[segIdx], clamp(local, 0, 1));
}

/**
 * Where the courier marker is: it waits at the restaurant while the food is
 * being prepared (first ~22% of the demo timeline), then travels the route.
 */
export function travelFor(info: OrderStatusInfo): number {
  if (info.done) return 1;
  return clamp((info.progress - 0.22) / 0.78, 0, 1);
}
