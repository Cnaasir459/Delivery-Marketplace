import type { Catalog, MenuItem, Offer, OptionGroup, Promo, Restaurant } from '../data/types';

export type PromoCodeMap = Record<string, Promo>;

export const TAX_RATE = 0.0875;
export const SERVICE_RATE = 0.1;
export const DASHPASS_MIN = 1200;

export interface Selection {
  group: string;
  choice: string;
  price: number;
}

export interface CartItem {
  key: string;
  itemId: string;
  name: string;
  emoji: string;
  unitPrice: number;
  qty: number;
  selections: Selection[];
  note: string;
}

export interface Cart {
  restaurantId: string | null;
  items: CartItem[];
  code: string | null;
  tipPct: number | 'custom';
  tipCustomCents: number;
}

export interface Totals {
  subtotal: number;
  offer: Offer | null;
  offerDisc: number;
  promo: Promo | null;
  promoDisc: number;
  promoEligible: boolean;
  deliveryFee: number;
  deliveryDisc: number;
  deliveryFree: boolean;
  serviceFee: number;
  tax: number;
  tip: number;
  tipPct: number | 'custom';
  discountTotal: number;
  total: number;
  pickup: boolean;
  count: number;
}

export function freshCart(): Cart {
  return { restaurantId: null, items: [], code: null, tipPct: 18, tipCustomCents: 300 };
}

export function cartCount(cart: Cart): number {
  return cart.items.reduce((n, it) => n + it.qty, 0);
}

export function normalizeCart(raw: unknown, catalog: Catalog): Cart {
  const cart = freshCart();
  if (!raw || typeof raw !== 'object') return cart;
  const r = raw as Record<string, unknown>;
  const getRest = (id: string) => catalog.RESTAURANTS.find((x) => x.id === id);
  if (typeof r.restaurantId === 'string' && getRest(r.restaurantId) && Array.isArray(r.items)) {
    cart.restaurantId = r.restaurantId;
    const items = (r.items as Record<string, unknown>[])
      .filter((it) => it && it.itemId && typeof it.unitPrice === 'number' && Number(it.qty) > 0 && it.key)
      .map((it) => ({
        key: String(it.key),
        itemId: String(it.itemId),
        name: String(it.name || ''),
        emoji: typeof it.emoji === 'string' && it.emoji ? it.emoji : '🍽️',
        unitPrice: Number(it.unitPrice),
        qty: Math.max(1, Math.min(30, Math.round(Number(it.qty)) || 1)),
        selections: Array.isArray(it.selections) ? (it.selections as Selection[]) : [],
        note: String(it.note || ''),
      }));
    cart.items = items;
    if (!cart.items.length) cart.restaurantId = null;
  }
  if (typeof r.code === 'string' && catalog.PROMO_CODES[r.code]) cart.code = r.code;
  const pct = r.tipPct;
  if (pct === 'custom' || [0, 18, 20, 25].includes(Number(pct))) cart.tipPct = pct === 'custom' ? 'custom' : Number(pct);
  if (typeof r.tipCustomCents === 'number' && r.tipCustomCents >= 0) cart.tipCustomCents = Math.round(r.tipCustomCents);
  return cart;
}

export function discountFor(offer: Offer | Promo | null | undefined, subtotal: number): number {
  if (!offer || subtotal < (offer.min || 0)) return 0;
  if (offer.type === 'pct') return Math.min(offer.cap == null ? Infinity : offer.cap, Math.round((subtotal * (offer.value || 0)) / 100));
  if (offer.type === 'flat') return Math.min(subtotal, offer.value || 0);
  return 0;
}

export function computeTotals(cart: Cart, restaurant: Restaurant | null, pickup: boolean, promos: PromoCodeMap): Totals {
  const subtotal = cart.items.reduce((s, it) => s + it.unitPrice * it.qty, 0);

  const offer = restaurant ? restaurant.offer : null;
  const offerDisc = restaurant ? discountFor(offer, subtotal) : 0;

  const promo = cart.code && promos[cart.code] ? promos[cart.code] : null;
  let promoDisc = 0;
  let promoEligible = false;
  let promoFreeDelivery = false;
  if (promo && restaurant) {
    if (promo.type === 'free_delivery') {
      promoEligible = true;
      promoFreeDelivery = true;
    } else if (subtotal >= (promo.min || 0)) {
      promoEligible = true;
      promoDisc = discountFor(promo, subtotal);
    }
  }

  const deliveryFee = pickup ? 0 : restaurant ? restaurant.fee || 0 : 0;
  let deliveryDisc = 0;
  if (!pickup && restaurant && deliveryFee > 0) {
    const offerFree = !!offer && offer.type === 'free_delivery' && subtotal >= (offer.min || 0);
    const dashFree = restaurant.dashPass && subtotal >= DASHPASS_MIN;
    if (promoFreeDelivery || offerFree || dashFree) deliveryDisc = deliveryFee;
  }

  const serviceFee = Math.round(subtotal * SERVICE_RATE);
  const tax = Math.round(subtotal * TAX_RATE);
  let tip = 0;
  if (!pickup) {
    if (cart.tipPct === 'custom') tip = Math.max(0, Math.round(cart.tipCustomCents || 0));
    else tip = Math.round((subtotal * (Number(cart.tipPct) || 0)) / 100);
  }

  const total = Math.max(0, subtotal + deliveryFee - deliveryDisc + serviceFee + tax + tip - offerDisc - promoDisc);

  return {
    subtotal,
    offer,
    offerDisc,
    promo,
    promoDisc,
    promoEligible,
    deliveryFee,
    deliveryDisc,
    deliveryFree: deliveryFee - deliveryDisc === 0,
    serviceFee,
    tax,
    tip,
    tipPct: cart.tipPct,
    discountTotal: offerDisc + promoDisc,
    total,
    pickup,
    count: cartCount(cart),
  };
}

/** Plain-language delivery fee note ("FREEDEL", "offer", "DashPass") shown next to the fee line. */
export function feeNote(totals: Totals, restaurant: Restaurant | null): string {
  if (!(totals.deliveryDisc > 0 && totals.deliveryFee > 0)) return '';
  if (totals.promo && totals.promo.type === 'free_delivery') return ' · ' + totals.promo.code;
  if (restaurant && restaurant.offer && restaurant.offer.type === 'free_delivery') return ' · offer';
  if (restaurant && restaurant.dashPass) return ' · DashPass';
  return '';
}

/* ------------------------------ Item options ------------------------------ */

export interface ItemGroup {
  key: string;
  group: OptionGroup;
}

export function itemGroups(item: MenuItem | undefined, optionGroups: Record<string, OptionGroup>): ItemGroup[] {
  if (!item || !item.opt) return [];
  return item.opt.map((k) => ({ key: k, group: optionGroups[k] })).filter((g) => !!g.group);
}

/** choices: group key → selected index (radio) or selected indices (checkbox). */
export type DraftChoices = Record<string, number | number[]>;

export function defaultChoices(groups: ItemGroup[]): DraftChoices {
  const out: DraftChoices = {};
  for (const g of groups) {
    if (g.group.type === 'radio') out[g.key] = 0;
    else out[g.key] = [];
  }
  return out;
}

export function draftUnitPrice(item: MenuItem, groups: ItemGroup[], choices: DraftChoices): number {
  let total = item.price;
  for (const g of groups) {
    const sel = choices[g.key];
    if (g.group.type === 'radio') {
      const c = g.group.choices[sel as number];
      if (c) total += c.price || 0;
    } else if (Array.isArray(sel)) {
      for (const idx of sel) {
        const c = g.group.choices[idx];
        if (c) total += c.price || 0;
      }
    }
  }
  return total;
}

export function draftSelections(groups: ItemGroup[], choices: DraftChoices): Selection[] {
  const selections: Selection[] = [];
  for (const g of groups) {
    const sel = choices[g.key];
    if (g.group.type === 'radio') {
      const c = g.group.choices[sel as number];
      if (c) selections.push({ group: g.group.label, choice: c.name, price: c.price || 0 });
    } else if (Array.isArray(sel)) {
      [...sel]
        .sort((a, b) => a - b)
        .forEach((idx) => {
          const c = g.group.choices[idx];
          if (c) selections.push({ group: g.group.label, choice: c.name, price: c.price || 0 });
        });
    }
  }
  return selections;
}

export function selectionSummary(selections: Selection[] | undefined): string {
  return (selections || []).map((s) => s.choice).join(', ');
}

export function cartItemKey(itemId: string, selections: Selection[], note: string): string {
  return (
    itemId +
    '|' +
    selections.map((s) => s.group + ':' + s.choice).join('+') +
    '|' +
    (note || '').trim().toLowerCase()
  );
}

/** Adds an item to a cart (same key merging + qty clamp rules as the web app). */
export function addCartItem(
  cart: Cart,
  restaurantId: string,
  item: Pick<MenuItem, 'id' | 'name' | 'emoji'>,
  selections: Selection[],
  note: string,
  qty: number,
  unitPrice: number
): Cart {
  const key = cartItemKey(item.id, selections, note);
  const items = cart.items.map((it) => ({ ...it, selections: [...it.selections] }));
  const existing = items.find((it) => it.key === key);
  if (existing) existing.qty = Math.max(1, Math.min(30, existing.qty + qty));
  else
    items.push({
      key,
      itemId: item.id,
      name: item.name,
      emoji: item.emoji || '🍽️',
      unitPrice,
      qty: Math.max(1, Math.min(30, qty || 1)),
      selections,
      note: note || '',
    });
  return { ...cart, restaurantId, code: cart.restaurantId === restaurantId ? cart.code : null, items };
}

export function findMenuItem(catalog: Catalog, restaurantId: string, itemId: string): { restaurant: Restaurant; item: MenuItem } | null {
  const restaurant = catalog.RESTAURANTS.find((r) => r.id === restaurantId) || null;
  if (!restaurant) return null;
  for (const section of restaurant.menu) {
    for (const item of section.items) {
      if (item.id === itemId) return { restaurant, item };
    }
  }
  return null;
}
