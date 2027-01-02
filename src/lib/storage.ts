import AsyncStorage from '@react-native-async-storage/async-storage';

export const LS_PREFIX = 'somalidash_v1_';

export const STORAGE_KEYS = ['location', 'browseLocation', 'cart', 'user', 'favorites', 'lastOrder', 'language', 'savedAddresses'] as const;
export type StorageKey = (typeof STORAGE_KEYS)[number];

function full(key: StorageKey): string {
  return LS_PREFIX + key;
}

function safeParse(raw: string | null | undefined): unknown {
  if (raw == null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Reads all persisted demo state in one round-trip. Never throws. */
export async function loadPersisted(): Promise<Partial<Record<StorageKey, unknown>>> {
  const out: Partial<Record<StorageKey, unknown>> = {};
  try {
    const pairs = await AsyncStorage.multiGet(STORAGE_KEYS.map(full));
    for (const [k, raw] of pairs) {
      const name = k.slice(LS_PREFIX.length) as StorageKey;
      out[name] = safeParse(raw);
    }
  } catch {
    // Storage unavailable — fall back to in-memory defaults.
  }
  return out;
}

export async function persist(key: StorageKey, value: unknown): Promise<void> {
  try {
    if (value == null) await AsyncStorage.removeItem(full(key));
    else await AsyncStorage.setItem(full(key), JSON.stringify(value));
  } catch {
    // Ignore write failures (private mode, quota) — the app keeps working in memory.
  }
}
