import type { Catalog, City, Town } from '../data/types';
import type { LocationState } from './checkout';

export function getCity(catalog: Catalog, id: string | null | undefined): City | null {
  return catalog.CITIES.find((c) => c.id === id) || null;
}

export function currentCity(catalog: Catalog, location: Pick<LocationState, 'cityId'> | null | undefined): City {
  return getCity(catalog, location && location.cityId) || catalog.CITIES[0];
}

export function townsFor(catalog: Catalog, cityId: string): Town[] {
  return catalog.TOWNS.filter((town) => town.cityId === cityId);
}

export function townName(catalog: Catalog, cityId: string, townId: string): string {
  return catalog.TOWNS.find((town) => town.cityId === cityId && town.id === townId)?.name || '';
}

const SOMALI_CITY_COORDS: Record<string, { latitude: number; longitude: number }> = {
  hga: { latitude: 9.5600, longitude: 44.0650 },
  mgq: { latitude: 2.0469, longitude: 45.3182 },
  bbr: { latitude: 10.4396, longitude: 45.0143 },
  brm: { latitude: 9.9362, longitude: 43.1826 },
  bru: { latitude: 9.5221, longitude: 45.5336 },
  bsa: { latitude: 11.2842, longitude: 49.1816 },
  'ceel-afweyn': { latitude: 10.3343, longitude: 47.2253 },
  ceerigaabo: { latitude: 10.6167, longitude: 47.3670 },
  laasqoray: { latitude: 11.1600, longitude: 48.1967 },
  'las-anod': { latitude: 8.4774, longitude: 47.3597 },
  garowe: { latitude: 8.4054, longitude: 48.4845 },
  galkayo: { latitude: 6.7697, longitude: 47.4308 },
  qardho: { latitude: 9.5056, longitude: 49.0865 },
  iskushuban: { latitude: 10.2800, longitude: 50.2300 },
  galdogob: { latitude: 7.0100, longitude: 47.0000 },
  jariiban: { latitude: 7.6000, longitude: 48.6000 },
  hobyo: { latitude: 5.3500, longitude: 48.5250 },
  dhusamareb: { latitude: 5.5350, longitude: 46.3867 },
  cabudwaaq: { latitude: 5.2500, longitude: 46.0500 },
  galhareeri: { latitude: 4.8500, longitude: 46.6500 },
  beledweyne: { latitude: 4.7350, longitude: 45.2036 },
  'buulo-burte': { latitude: 3.8500, longitude: 45.5700 },
  jowhar: { latitude: 2.7800, longitude: 45.5000 },
  adale: { latitude: 2.7500, longitude: 46.3200 },
  balcad: { latitude: 2.3600, longitude: 45.3900 },
  mero: { latitude: 2.9300, longitude: 45.5000 },
  afgooye: { latitude: 2.1381, longitude: 45.1212 },
  marka: { latitude: 1.7159, longitude: 44.7717 },
  baraawe: { latitude: 1.1132, longitude: 44.0303 },
  'wanla-weyn': { latitude: 2.6200, longitude: 44.9000 },
  qoryoley: { latitude: 1.7878, longitude: 44.5312 },
  baidoa: { latitude: 3.1138, longitude: 43.6497 },
  burhakaba: { latitude: 2.7875, longitude: 44.0764 },
  dinsoor: { latitude: 2.4100, longitude: 42.9800 },
  xudur: { latitude: 4.1213, longitude: 43.8894 },
  waajid: { latitude: 3.8100, longitude: 43.2500 },
  rabdhure: { latitude: 4.1500, longitude: 43.6200 },
  garbaharey: { latitude: 3.3289, longitude: 42.2209 },
  bardhere: { latitude: 2.3400, longitude: 42.2800 },
  lug: { latitude: 3.8000, longitude: 42.5400 },
  'belet-hawa': { latitude: 3.9300, longitude: 41.8700 },
  jilib: { latitude: 0.4880, longitude: 42.7854 },
  'bu-aale': { latitude: 1.0833, longitude: 42.5833 },
  kismayo: { latitude: -0.3587, longitude: 42.5454 },
  afmadow: { latitude: 0.5167, longitude: 42.0800 },
  badhaadhe: { latitude: -1.2200, longitude: 41.8600 },
  jamame: { latitude: 0.0733, longitude: 42.7433 },
  baki: { latitude: 10.3800, longitude: 43.3800 },
  zeila: { latitude: 11.3536, longitude: 43.4728 },
  buuhoodle: { latitude: 8.2400, longitude: 46.3200 },
  baligubadle: { latitude: 9.3500, longitude: 44.0000 },
  sheikh: { latitude: 9.9333, longitude: 45.2000 },
  huddun: { latitude: 9.0900, longitude: 47.4900 },
  taleh: { latitude: 9.1500, longitude: 48.4300 },
  caynabo: { latitude: 8.9500, longitude: 47.0000 },
  badhan: { latitude: 10.7147, longitude: 48.3349 },
  dangorayo: { latitude: 8.8200, longitude: 49.3300 },
  eyl: { latitude: 7.9800, longitude: 49.8200 },
  burtinle: { latitude: 7.0000, longitude: 48.5500 },
  jalalaqsi: { latitude: 3.3333, longitude: 45.5833 },
  matabaan: { latitude: 5.3000, longitude: 45.5000 },
};

function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function nearestSomaliCity(
  catalog: Catalog,
  coordinates: { latitude: number; longitude: number }
): City | null {
  if (
    coordinates.latitude < -2 ||
    coordinates.latitude > 12.5 ||
    coordinates.longitude < 40 ||
    coordinates.longitude > 52
  ) {
    return null;
  }
  let nearest: City | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const city of catalog.CITIES) {
    const point = SOMALI_CITY_COORDS[city.id];
    if (!point) continue;
    const distance = distanceKm(coordinates, point);
    if (distance < nearestDistance) {
      nearest = city;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function defaultLocation(catalog: Catalog): LocationState {
  const home = catalog.SAVED_ADDRESSES[0];
  return {
    address: home.address,
    apt: home.apt,
    city: home.city,
    town: '',
    townId: '',
    state: home.state,
    zip: home.zip,
    cityId: home.cityId,
    mode: 'delivery',
    label: home.label,
  };
}

export function normalizeLocation(raw: unknown, catalog: Catalog): LocationState {
  if (!raw || typeof raw !== 'object') return defaultLocation(catalog);
  const r = raw as Record<string, unknown>;
  const city = getCity(catalog, typeof r.cityId === 'string' ? r.cityId : null);
  if (!city) return defaultLocation(catalog);
  const townId = typeof r.townId === 'string' ? r.townId : '';
  const town = townName(catalog, city.id, townId);
  return {
    address: String(r.address || ''),
    apt: String(r.apt || ''),
    city: city.name,
    town,
    townId,
    state: city.state,
    zip: String(r.zip || city.zip || ''),
    cityId: city.id,
    mode: r.mode === 'pickup' ? 'pickup' : 'delivery',
    label: typeof r.label === 'string' ? r.label : '',
  };
}

export function cityLocation(catalog: Catalog, cityId: string, mode: 'delivery' | 'pickup' = 'delivery'): LocationState | null {
  const city = getCity(catalog, cityId);
  if (!city) return null;
  if (mode === 'pickup') {
    return { mode: 'pickup', cityId: city.id, city: city.name, town: '', townId: '', state: city.state, zip: city.zip, address: '', apt: '', label: '' };
  }
  const sample = catalog.ADDRESS_SUGGESTIONS.find((s) => s.cityId === city.id);
  return {
    mode: 'delivery',
    cityId: city.id,
    city: city.name,
    town: '',
    townId: '',
    state: city.state,
    zip: city.zip,
    address: sample ? sample.address : city.name + ' City Hall',
    apt: '',
    label: '',
  };
}

export function locationFromSaved(catalog: Catalog, savedId: string): LocationState | null {
  const a = catalog.SAVED_ADDRESSES.find((s) => s.id === savedId);
  if (!a) return null;
  return { mode: 'delivery', cityId: a.cityId, address: a.address, apt: a.apt, city: a.city, town: '', townId: '', state: a.state, zip: a.zip, label: a.label };
}

export function locationFromSuggestion(catalog: Catalog, index: number): LocationState | null {
  const s = catalog.ADDRESS_SUGGESTIONS[index];
  if (!s) return null;
  return { mode: 'delivery', cityId: s.cityId, address: s.address, apt: '', city: s.city, town: '', townId: '', state: s.state, zip: s.zip, label: '' };
}

export type HeroResult = { ok: true; location: LocationState } | { ok: false; error: string };

const HERO_ERROR = 'We couldn\'t find that address. Try "Road 1, Jigjiga Yar", "Mogadishu", or pick a popular city below.';

/** Resolves the hero address box the same way as the web app (exact, partial, city or typed address). */
export function resolveHeroAddress(rawInput: string, currentCityId: string, catalog: Catalog): HeroResult {
  const raw = String(rawInput || '').trim();
  if (!raw) return { ok: false, error: 'Enter a delivery address or pick a city below.' };
  const norm = (t: string) => t.toLowerCase().replace(/[,\s]+/g, ' ').trim();
  const q = norm(raw);

  let exact: (typeof catalog.ADDRESS_SUGGESTIONS)[number] | null = null;
  let partial: (typeof catalog.ADDRESS_SUGGESTIONS)[number] | null = null;
  for (const s of catalog.ADDRESS_SUGGESTIONS) {
    const full = norm(s.address + ', ' + s.city + ', ' + s.state + ' ' + s.zip);
    const short = norm(s.address + ', ' + s.city);
    if (full === q || short === q) exact = s;
    if (!partial && q.length >= 4 && (full.indexOf(q) !== -1 || short.indexOf(q) !== -1)) partial = s;
  }
  const match = exact || partial;
  if (match) {
    return {
      ok: true,
      location: { mode: 'delivery', cityId: match.cityId, address: match.address, apt: '', city: match.city, town: '', townId: '', state: match.state, zip: match.zip, label: '' },
    };
  }

  let city: City | null = null;
  for (const c of catalog.CITIES) {
    if (
      q === c.name.toLowerCase() ||
      q === (c.name + ', ' + c.state).toLowerCase() ||
      q === c.name.toLowerCase() + ' ' + c.state.toLowerCase() ||
      (c.zip && q === c.zip)
    ) {
      city = c;
    }
  }
  if (city) return { ok: true, location: cityLocation(catalog, city.id, 'delivery') as LocationState };

  if (/\d/.test(raw) && raw.length >= 5 && /[a-z]/i.test(raw)) {
    const c2 = currentCity(catalog, { cityId: currentCityId });
    return {
      ok: true,
      location: { mode: 'delivery', cityId: c2.id, address: raw, apt: '', city: c2.name, town: '', townId: '', state: c2.state, zip: c2.zip, label: '' },
    };
  }
  return { ok: false, error: HERO_ERROR };
}
