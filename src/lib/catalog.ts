import type { Catalog, Cuisine, Restaurant } from '../data/types';

export type SortKey = 'recommended' | 'rating' | 'eta' | 'fee';

export interface Filters {
  category: string;
  sort: SortKey;
  flags: { offers?: boolean; under30?: boolean; toprated?: boolean; freedelivery?: boolean; dashpass?: boolean };
  query: string;
}

export const DEFAULT_FILTERS: Filters = { category: 'all', sort: 'recommended', flags: {}, query: '' };

export const FILTER_CHIPS: { key: keyof Filters['flags']; label: string; icon: string }[] = [
  { key: 'offers', label: 'Offers', icon: 'tag' },
  { key: 'under30', label: 'Under 30 min', icon: 'clock' },
  { key: 'toprated', label: 'Top rated', icon: 'star' },
  { key: 'freedelivery', label: 'Free delivery', icon: 'scooter' },
  { key: 'dashpass', label: 'DashPass', icon: 'bolt' },
];

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'recommended', label: 'Recommended' },
  { key: 'rating', label: 'Rating' },
  { key: 'eta', label: 'Delivery time' },
  { key: 'fee', label: 'Delivery fee' },
];

export function fmtReviews(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k+';
  return String(n);
}

export function cuisineOf(catalog: Catalog, r: Pick<Restaurant, 'cuisine'>): Cuisine {
  return catalog.CUISINES[r.cuisine] || catalog.CUISINES.pizza;
}

export function findRestaurant(catalog: Catalog, id: string | null | undefined): Restaurant | null {
  if (!id) return null;
  return catalog.RESTAURANTS.find((r) => r.id === id) || null;
}

export function cityRestaurants(catalog: Catalog, cityId: string): Restaurant[] {
  return catalog.RESTAURANTS.filter((r) => r.cityId === cityId);
}

export function availableCuisines(catalog: Catalog, restaurants: Restaurant[]): string[] {
  const set: Record<string, boolean> = {};
  restaurants.forEach((r) => (set[r.cuisine] = true));
  return Object.keys(catalog.CUISINES).filter((k) => set[k]);
}

export function hasFreeDelivery(r: Restaurant): boolean {
  return r.fee === 0 || !!(r.offer && r.offer.type === 'free_delivery') || r.dashPass;
}

export function restaurantHaystack(catalog: Catalog, r: Restaurant): string {
  const c = catalog.CUISINES[r.cuisine];
  const dishes: string[] = [];
  r.menu.forEach((g) => g.items.forEach((it) => dishes.push(it.name)));
  return (r.name + ' ' + (c ? c.label : r.cuisine) + ' ' + r.address + ' ' + dishes.join(' ')).toLowerCase();
}

export function filterRestaurants(catalog: Catalog, restaurants: Restaurant[], f: Filters): Restaurant[] {
  const q = (f.query || '').trim().toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  const list = restaurants.filter((r) => {
    if (f.category !== 'all' && r.cuisine !== f.category) return false;
    if (f.flags.offers && !r.offer) return false;
    if (f.flags.under30 && r.etaMax > 30) return false;
    if (f.flags.toprated && r.rating < 4.7) return false;
    if (f.flags.freedelivery && !hasFreeDelivery(r)) return false;
    if (f.flags.dashpass && !r.dashPass) return false;
    if (tokens.length) {
      const hay = restaurantHaystack(catalog, r);
      for (const t of tokens) if (hay.indexOf(t) === -1) return false;
    }
    return true;
  });
  const sort = f.sort;
  list.sort((a, b) => {
    if (sort === 'rating') return b.rating - a.rating || b.reviews - a.reviews;
    if (sort === 'eta') return a.etaMin - b.etaMin || a.etaMax - b.etaMax;
    if (sort === 'fee') return (a.fee || 0) - (b.fee || 0) || b.rating - a.rating;
    const sa = a.rating * 10 + (a.offer ? 3 : 0) + (a.dashPass ? 1 : 0) - a.distance * 0.6;
    const sb = b.rating * 10 + (b.offer ? 3 : 0) + (b.dashPass ? 1 : 0) - b.distance * 0.6;
    return sb - sa;
  });
  return list;
}

/** Stable pseudo-random 0..1 used for decorative cover layouts. */
export function seeded(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}
