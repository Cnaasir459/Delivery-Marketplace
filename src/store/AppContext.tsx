import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as ExpoLocation from 'expo-location';
import { CATALOG } from '../data/catalog';
import { supabase } from '../lib/supabase';
import type { MenuItem, Provider, Restaurant, SavedAddress } from '../data/types';
import type { CheckoutDetails, LocationState } from '../lib/checkout';
import { clamp, makeOrderId, nowIso } from '../lib/format';
import {
  applyPromoCode,
  type PaymentState,
} from '../lib/payment';
import { formatSomaliPhone, phoneDigits } from '../lib/phone';
import { DEFAULT_FILTERS, type Filters, type SortKey } from '../lib/catalog';
import {
  cityLocation,
  defaultLocation,
  nearestSomaliCity,
  normalizeLocation,
  resolveHeroAddress,
  type HeroResult,
} from '../lib/location';
import { loadPersisted, persist } from '../lib/storage';
import {
  addCartItem,
  computeTotals,
  freshCart,
  normalizeCart,
  type Cart,
  type Selection,
  type Totals,
} from '../lib/totals';
import {
  stagesFor,
  type Order,
  type OrderDetails,
  type OrderItem,
} from '../lib/tracking';
import { resolveTrustedRole } from '../lib/role-routing';

export interface User {
  name: string;
  email: string;
  phone: string;
  phoneVerified: boolean;
  id: string;
  role: 'customer' | 'merchant' | 'dasher' | 'admin';
  accountStatus: 'active' | 'suspended' | 'restricted';
  applicationStatus: 'pending' | 'under_review' | 'approved' | 'rejected' | 'suspended' | null;
}

export interface Toast {
  id: number;
  message: string;
  type: 'ok' | 'error';
}

export type Overlay =
  | { type: 'location'; purpose?: 'delivery' | 'browse' }
  | { type: 'cart' }
  | { type: 'item'; restaurantId: string; itemId: string }
  | null;

interface ConfirmView {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
}

interface AppContextValue {
  hydrated: boolean;
  authReady: boolean;
  catalog: typeof CATALOG;
  location: LocationState;
  browseLocation: LocationState;
  savedAddresses: SavedAddress[];
  user: User | null;
  favorites: string[];
  cart: Cart;
  lastOrder: Order | null;
  filters: Filters;
  heroHidden: boolean;
  topSearchOpen: boolean;
  overlay: Overlay;
  confirm: ConfirmView | null;
  toasts: Toast[];
  language: 'en' | 'so';
  setLanguage: (language: 'en' | 'so') => void;

  setHeroHidden: (hidden: boolean) => void;
  openTopSearch: () => void;
  closeTopSearch: () => void;
  setQuery: (query: string) => void;
  setCategory: (category: string) => void;
  setSort: (sort: SortKey) => void;
  toggleFilter: (key: keyof Filters['flags']) => void;
  resetFilters: () => void;

  openLocation: () => void;
  openBrowseLocation: () => void;
  openCart: () => void;
  openItem: (restaurantId: string, itemId: string) => void;
  closeOverlay: () => void;

  requestConfirm: (opts: ConfirmOptions) => void;
  resolveConfirm: (yes: boolean) => void;

  applyLocation: (loc: LocationState) => void;
  applyBrowseLocation: (loc: LocationState) => void;
  refreshLocation: () => Promise<void>;
  saveAddress: (address: Omit<SavedAddress, 'id'>) => void;
  pickCity: (cityId: string, mode?: 'delivery' | 'pickup') => void;
  submitHeroAddress: (raw: string) => HeroResult;

  toggleFavorite: (restaurantId: string) => void;
  addToCart: (
    restaurant: Restaurant,
    item: Pick<MenuItem, 'id' | 'name' | 'emoji'>,
    selections: Selection[],
    note: string,
    qty: number,
    unitPrice: number
  ) => void;
  adjustQty: (key: string, delta: number) => void;
  removeCartItem: (key: string) => void;
  applyPromo: (raw: string) => boolean;
  removePromo: () => void;
  setTip: (value: number | 'custom') => void;
  setCustomTip: (dollars: string | number) => void;

  signOut: () => void;

  placeOrder: (details: CheckoutDetails, payment: PaymentState) => Order | null;
  clearCart: () => void;
  reorderLast: () => string | null;

  totalsFor: (restaurant?: Restaurant | null) => Totals;
  toast: (message: string, type?: 'ok' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function getRestaurant(id: string | null | undefined): Restaurant | null {
  if (!id) return null;
  return CATALOG.RESTAURANTS.find((r) => r.id === id) || null;
}

export function getProvider(id: string | null | undefined): Provider {
  return (id && CATALOG.PROVIDERS[id]) || CATALOG.PROVIDERS.evc;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [location, setLocation] = useState<LocationState>(() => defaultLocation(CATALOG));
  const [browseLocation, setBrowseLocation] = useState<LocationState>(() => defaultLocation(CATALOG));
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<Cart>(() => freshCart());
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [filters, setFiltersState] = useState<Filters>({ ...DEFAULT_FILTERS, flags: {} });
  const [heroHidden, setHeroHiddenState] = useState(false);
  const [topSearchOpen, setTopSearchOpen] = useState(false);
  const [language, setLanguageState] = useState<'en' | 'so'>('en');
  const [locationPermission, setLocationPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [confirm, setConfirm] = useState<ConfirmView | null>(null);
  const confirmCb = useRef<(() => void) | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  /* ------------------------------- Hydration ------------------------------- */
  useEffect(() => {
    let alive = true;
    loadPersisted().then((raw) => {
      if (!alive) return;
      const restoredLocation = normalizeLocation(raw.location, CATALOG);
      setLocation(restoredLocation);
      setBrowseLocation(normalizeLocation(raw.browseLocation || raw.location, CATALOG));
      if (Array.isArray(raw.savedAddresses)) {
        setSavedAddresses(raw.savedAddresses.filter((item): item is SavedAddress => {
          if (!item || typeof item !== 'object') return false;
          const address = item as SavedAddress;
          return typeof address.id === 'string' && typeof address.address === 'string' && typeof address.city === 'string';
        }));
      }
      setLanguageState(raw.language === 'so' ? 'so' : 'en');
      const u = raw.user as Partial<User> | null | undefined;
      if (u && typeof u.email === 'string' && u.email) {
        setUser({
          id: typeof u.id === 'string' ? u.id : '',
          name: typeof u.name === 'string' && u.name ? u.name : u.email.split('@')[0],
          email: u.email,
          phone: typeof u.phone === 'string' ? u.phone : '',
          phoneVerified: typeof u.phoneVerified === 'boolean' ? u.phoneVerified : false,
          role: u.role || 'customer',
          accountStatus: u.accountStatus || 'active',
          applicationStatus: u.applicationStatus || null,
        });
      } else {
        setUser(null);
      }
      if (Array.isArray(raw.favorites)) {
        setFavorites(
          Array.from(new Set(raw.favorites.filter((id): id is string => typeof id === 'string' && !!getRestaurant(id))))
        );
      }
      setCart(normalizeCart(raw.cart, CATALOG));
      if (raw.lastOrder && typeof raw.lastOrder === 'object' && typeof (raw.lastOrder as Order).id === 'string') {
        setLastOrder(raw.lastOrder as Order);
      } else {
        setLastOrder(null);
      }
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const syncAuth = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data.session?.user;
        if (!alive) return;
        if (!sessionUser) {
          setUser(null);
          setAuthReady(true);
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name,email,phone,role,is_active')
          .eq('id', sessionUser.id)
          .maybeSingle();

        if (profile?.is_active === false) {
          await supabase.auth.signOut();
          if (!alive) return;
          setUser(null);
          return;
        }
        const { data: accountState } = await supabase
          .from('account_statuses')
          .select('status')
          .eq('user_id', sessionUser.id)
          .maybeSingle();
        const role = profile?.role || null;
        const [{ data: merchantApplication }, { data: dasherApplication }] = await Promise.all([
          supabase.from('merchant_applications').select('application_status,application_data').eq('user_id', sessionUser.id).maybeSingle(),
          supabase.from('dasher_applications').select('application_status,application_data').eq('user_id', sessionUser.id).maybeSingle(),
        ]);
        const application = role === 'merchant'
          ? merchantApplication
          : role === 'dasher'
            ? dasherApplication
            : merchantApplication || dasherApplication;
        const applicationData = (application?.application_data || {}) as Record<string, unknown>;
        const identityDocuments = applicationData.identity_documents as { front_path?: unknown; back_path?: unknown } | undefined;
        const hasIdentityDocuments = typeof identityDocuments?.front_path === 'string' && !!identityDocuments.front_path
          && typeof identityDocuments?.back_path === 'string' && !!identityDocuments.back_path;
        const applicationStatus = hasIdentityDocuments ? application?.application_status || null : null;
        const effectiveRole = resolveTrustedRole(role);
        if (!effectiveRole) {
          setUser(null);
          return;
        }
        if (!alive) return;
        setUser({
          id: sessionUser.id,
          name: profile?.full_name || sessionUser.user_metadata?.full_name || sessionUser.phone || 'SomaliDash User',
          email: profile?.email || sessionUser.email || '',
          phone: profile?.phone || sessionUser.phone || '',
          phoneVerified: !!sessionUser.phone_confirmed_at,
          role: effectiveRole,
          accountStatus: accountState?.status || 'active',
          applicationStatus,
        });
      } finally {
        if (alive) setAuthReady(true);
      }
    };
    void syncAuth();
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      if (!session?.user) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      void syncAuth();
    });
    return () => {
      alive = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  /* ------------------------------ Persistence ------------------------------ */
  useEffect(() => {
    if (hydrated) void persist('location', location);
  }, [hydrated, location]);
  useEffect(() => {
    if (hydrated) void persist('browseLocation', browseLocation);
  }, [hydrated, browseLocation]);
  useEffect(() => {
    if (hydrated) void persist('savedAddresses', savedAddresses);
  }, [hydrated, savedAddresses]);
  useEffect(() => {
    if (hydrated) void persist('language', language);
  }, [hydrated, language]);
  useEffect(() => {
    if (hydrated) void persist('cart', cart);
  }, [hydrated, cart]);
  useEffect(() => {
    if (hydrated) void persist('favorites', favorites);
  }, [hydrated, favorites]);
  useEffect(() => {
    if (hydrated) void persist('user', user);
  }, [hydrated, user]);
  useEffect(() => {
    if (hydrated) void persist('lastOrder', lastOrder);
  }, [hydrated, lastOrder]);

  /* --------------------------------- Toast --------------------------------- */
  const toast = useCallback((message: string, type: 'ok' | 'error' = 'ok') => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-1), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  /* --------------------------------- Filters -------------------------------- */
  const setHeroHidden = useCallback((hidden: boolean) => setHeroHiddenState(hidden), []);
  const openTopSearch = useCallback(() => setTopSearchOpen(true), []);
  const closeTopSearch = useCallback(() => setTopSearchOpen(false), []);
  const setLanguage = useCallback((next: 'en' | 'so') => setLanguageState(next), []);
  const setQuery = useCallback((query: string) => {
    setFiltersState((prev) => ({ ...prev, query }));
  }, []);
  const setCategory = useCallback((category: string) => {
    setFiltersState((prev) => ({ ...prev, category }));
  }, []);
  const setSort = useCallback((sort: SortKey) => {
    setFiltersState((prev) => ({ ...prev, sort }));
  }, []);
  const toggleFilter = useCallback((key: keyof Filters['flags']) => {
    setFiltersState((prev) => ({ ...prev, flags: { ...prev.flags, [key]: !prev.flags[key] } }));
  }, []);
  const resetFilters = useCallback(() => {
    setFiltersState({ ...DEFAULT_FILTERS, flags: {} });
  }, []);

  /* -------------------------------- Overlays -------------------------------- */
  const openLocation = useCallback(() => setOverlay({ type: 'location', purpose: 'delivery' }), []);
  const openBrowseLocation = useCallback(() => setOverlay({ type: 'location', purpose: 'browse' }), []);
  const openCart = useCallback(() => setOverlay({ type: 'cart' }), []);
  const openItem = useCallback((restaurantId: string, itemId: string) => setOverlay({ type: 'item', restaurantId, itemId }), []);
  const closeOverlay = useCallback(() => setOverlay(null), []);

  const requestConfirm = useCallback((opts: ConfirmOptions) => {
    confirmCb.current = opts.onConfirm || null;
    setConfirm({
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel || 'Confirm',
      cancelLabel: opts.cancelLabel || 'Cancel',
    });
  }, []);

  const resolveConfirm = useCallback((yes: boolean) => {
    const cb = confirmCb.current;
    confirmCb.current = null;
    setConfirm(null);
    if (yes && cb) cb();
  }, []);

  /* -------------------------------- Location -------------------------------- */
  const applyLocation = useCallback(
    (loc: LocationState) => {
      const next = normalizeLocation(loc, CATALOG);
      setLocation(next);
      setBrowseLocation(next);
      setHeroHiddenState(true);
      setOverlay(null);
      setConfirm(null);
      toast(
        next.mode === 'pickup'
          ? 'Picking up near ' + next.city + ', ' + next.state
          : 'Delivering to ' + (next.address || next.city)
      );

    },
    [toast]
  );

  const applyBrowseLocation = useCallback((loc: LocationState) => {
    setBrowseLocation(normalizeLocation(loc, CATALOG));
    setOverlay(null);
    setConfirm(null);
  }, []);

  const detectCurrentLocation = useCallback(async () => {
    let permission = await ExpoLocation.getForegroundPermissionsAsync();
    if (permission.status !== 'granted' && permission.canAskAgain) {
      permission = await ExpoLocation.requestForegroundPermissionsAsync();
    }
    if (permission.status !== 'granted') {
      setLocationPermission('denied');
      toast(
        permission.canAskAgain
          ? 'Allow SomaliDash to access your location to detect your delivery area.'
          : 'Location access is disabled. Enable it for SomaliDash in your iPhone Settings.',
        'error'
      );
      return;
    }
    setLocationPermission('granted');

    // Prefer a recent GPS fix for faster startup, then request a fresh fix.
    let position = await ExpoLocation.getLastKnownPositionAsync({
      maxAge: 5 * 60 * 1000,
      requiredAccuracy: 2000,
    }).catch(() => null);
    if (!position) {
      position = await ExpoLocation.getCurrentPositionAsync({
        accuracy: ExpoLocation.Accuracy.Balanced,
        mayShowUserSettingsDialog: true,
      });
    }

    const city = nearestSomaliCity(CATALOG, position.coords);
    if (!city) {
      toast('Your GPS location is outside the SomaliDash service area. Choose your city manually.', 'error');
      return;
    }
    let place: ExpoLocation.LocationGeocodedAddress | null = null;
    try {
      [place] = await ExpoLocation.reverseGeocodeAsync(position.coords);
    } catch {
      place = null;
    }
    const townText = [place?.district, place?.street, place?.name, place?.subregion]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const town = CATALOG.TOWNS.find((item) =>
      item.cityId === city.id &&
      townText.includes(item.name.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ''))
    );
    const detected = cityLocation(CATALOG, city.id, 'delivery');
    if (!detected) return;
    applyLocation({
      ...detected,
      town: town?.name || '',
      townId: town?.id || '',
      address: [place?.street, place?.name, town?.name, city.name].filter(Boolean).join(', '),
      label: town?.name || city.name,
    });
    toast('Location updated to ' + (town?.name || city.name) + '.', 'ok');
  }, [applyLocation, toast]);

  const refreshLocation = useCallback(async () => {
    try {
      await detectCurrentLocation();
    } catch {
      setLocationPermission('denied');
      toast('Unable to detect your location. Check GPS and location permissions, then try again.', 'error');
    }
  }, [detectCurrentLocation, toast]);

  useEffect(() => {
    if (!hydrated || locationPermission !== 'unknown') return;
    void refreshLocation();
  }, [hydrated, locationPermission, refreshLocation]);

  const saveAddressAction = useCallback((address: Omit<SavedAddress, 'id'>) => {
    const id = 'custom-' + Date.now();
    setSavedAddresses((current) => [
      { ...address, id },
      ...current.filter((item) => item.address !== address.address || item.cityId !== address.cityId),
    ]);
  }, []);

  const pickCity = useCallback(
    (cityId: string, mode: 'delivery' | 'pickup' = 'delivery') => {
      const loc = cityLocation(CATALOG, cityId, mode);
      if (loc) applyLocation(loc);
    },
    [applyLocation]
  );

  const submitHeroAddress = useCallback(
    (raw: string): HeroResult => {
      const res = resolveHeroAddress(raw, location.cityId, CATALOG);
      if (res.ok) applyLocation(res.location);
      return res;
    },
    [applyLocation, location.cityId]
  );

  /* ------------------------------- Favorites -------------------------------- */
  const toggleFavorite = useCallback(
    (restaurantId: string) => {
      const r = getRestaurant(restaurantId);
      if (!r) return;
      const has = favorites.includes(restaurantId);
      setFavorites((prev) => (prev.includes(restaurantId) ? prev.filter((id) => id !== restaurantId) : [...prev, restaurantId]));
      toast(has ? 'Removed ' + r.name + ' from favorites' : 'Saved ' + r.name + ' to favorites');
    },
    [favorites, toast]
  );

  /* ---------------------------------- Cart ---------------------------------- */
  const addToCart = useCallback(
    (
      restaurant: Restaurant,
      item: Pick<MenuItem, 'id' | 'name' | 'emoji'>,
      selections: Selection[],
      note: string,
      qty: number,
      unitPrice: number
    ) => {
      if (!user) {
        setOverlay({ type: 'cart' });
        toast('Sign in with your Somali phone number before ordering.', 'error');
        return;
      }
      const current = getRestaurant(cart.restaurantId);
      const push = () => {
        setCart((prev) => addCartItem(prev, restaurant.id, item, selections, note, qty, unitPrice));
        toast(item.name + ' added to cart');
      };
      if (cart.items.length && current && current.id !== restaurant.id) {
        requestConfirm({
          title: 'Start a new cart?',
          message:
            'Your cart has items from ' + current.name + '. Adding ' + item.name + ' from ' + restaurant.name + ' will clear your current cart.',
          confirmLabel: 'New cart',
          cancelLabel: 'Keep my cart',
          onConfirm: () => {
            setCart(addCartItem(freshCart(), restaurant.id, item, selections, note, qty, unitPrice));
            toast(item.name + ' added to cart');
          },
        });
        return;
      }
      push();
    },
    [cart, requestConfirm, toast, user]
  );

  const clearCart = useCallback(() => setCart(freshCart()), []);

  const removeCartItem = useCallback(
    (key: string) => {
      setCart((prev) => {
        const items = prev.items.filter((it) => it.key !== key);
        return items.length ? { ...prev, items } : freshCart();
      });
      toast('Item removed from cart');
    },
    [toast]
  );

  const adjustQty = useCallback(
    (key: string, delta: number) => {
      const item = cart.items.find((it) => it.key === key);
      if (!item) return;
      const next = clamp(item.qty + delta, 0, 30);
      if (next <= 0) {
        if (item.qty <= 1) removeCartItem(key);
        return;
      }
      setCart((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.key === key ? { ...it, qty: clamp(next, 1, 30) } : it)),
      }));
    },
    [cart.items, removeCartItem]
  );

  const applyPromo = useCallback(
    (raw: string): boolean => {
      const res = applyPromoCode(cart, raw, CATALOG.PROMO_CODES);
      toast(res.message, res.ok ? 'ok' : 'error');
      if (res.ok && res.code) setCart((prev) => ({ ...prev, code: res.code }));
      return res.ok;
    },
    [cart, toast]
  );

  const removePromo = useCallback(() => {
    setCart((prev) => ({ ...prev, code: null }));
    toast('Promo code removed.');
  }, [toast]);

  const setTip = useCallback((value: number | 'custom') => {
    setCart((prev) => ({ ...prev, tipPct: value === 'custom' ? 'custom' : Number(value) || 0 }));
  }, []);

  const setCustomTip = useCallback((dollars: string | number) => {
    const n = parseFloat(String(dollars).replace(/[^0-9.]/g, ''));
    const cents = isNaN(n) ? 0 : clamp(Math.round(n * 100), 0, 20000);
    setCart((prev) => ({ ...prev, tipCustomCents: cents, tipPct: 'custom' }));
  }, []);

  /* --------------------------------- Account -------------------------------- */
  const signOut = useCallback(() => {
    void supabase.auth.signOut();
    setUser(null);
    toast('You have been signed out.');
  }, [toast]);

  /* --------------------------------- Orders --------------------------------- */
  const totalsFor = useCallback(
    (restaurant?: Restaurant | null) => {
      const r = restaurant === undefined ? getRestaurant(cart.restaurantId) : restaurant;
      return computeTotals(cart, r, location.mode === 'pickup', CATALOG.PROMO_CODES);
    },
    [cart, location.mode]
  );

  const placeOrder = useCallback(
    (details: CheckoutDetails, payment: PaymentState): Order | null => {
      if (payment.phase !== 'verified') return null;
      const restaurant = getRestaurant(cart.restaurantId);
      if (!restaurant || !cart.items.length) return null;
      const totals = computeTotals(cart, restaurant, location.mode === 'pickup', CATALOG.PROMO_CODES);
      const pickup = location.mode === 'pickup';
      const prov = getProvider(payment.provider);
      const sig = phoneDigits(payment.phone);
      const now = nowIso();
      const tl = payment.timeline;
      const items: OrderItem[] = cart.items.map((it) => ({
        key: it.key,
        itemId: it.itemId,
        name: it.name,
        emoji: it.emoji,
        qty: it.qty,
        unitPrice: it.unitPrice,
        selections: it.selections,
        note: it.note,
      }));
      const orderDetails: OrderDetails = {
        name: details.name.trim(),
        phone: formatSomaliPhone(details.phone),
        address: (details.address || '').trim(),
        apt: (details.apt || '').trim(),
        city: (details.city || '').trim(),
        state: (details.state || '').trim(),
        zip: '',
        instructions: (details.instructions || '').trim(),
        dropoff: details.dropoff,
      };
      const order: Order = {
        id: makeOrderId(),
        createdAt: now,
        status: 'confirmed',
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        restaurantAddress: restaurant.address,
        mode: pickup ? 'pickup' : 'delivery',
        items,
        itemsSummary: cart.items.map((it) => it.qty + '× ' + it.name).join(', '),
        totals: {
          subtotal: totals.subtotal,
          offerLabel: totals.offer ? totals.offer.label : '',
          offerDisc: totals.offerDisc,
          promoCode: totals.promo ? totals.promo.code : '',
          promoDisc: totals.promoDisc,
          deliveryFee: totals.deliveryFee,
          deliveryDisc: totals.deliveryDisc,
          deliveryFree: totals.deliveryFree,
          serviceFee: totals.serviceFee,
          tax: totals.tax,
          tip: totals.tip,
          total: totals.total,
        },
        details: orderDetails,
        payment: {
          provider: prov.id,
          providerName: prov.name,
          network: prov.network,
          method: 'mobile_money',
          phoneMasked: sig.slice(0, 2) + ' ••• ' + sig.slice(-4),
          txnRef: payment.txnRef,
          amount: totals.total,
          status: 'paid',
          label: prov.name + ' •••• ' + sig.slice(-4),
          timeline: {
            requestedAt: tl.requestedAt || now,
            authorizedAt: tl.authorizedAt || now,
            verifiedAt: tl.verifiedAt || now,
            confirmedAt: now,
          },
        },
        etaMin: pickup ? Math.max(5, restaurant.etaMin - 5) : restaurant.etaMin,
        etaMax: pickup ? Math.max(12, restaurant.etaMin + 5) : restaurant.etaMax,
        tracking: null,
        addressLine: '',
      };
      const st = stagesFor(order);
      order.tracking = { startedAt: now, duration: st[st.length - 1].at };
      order.addressLine = pickup
        ? restaurant.address
        : orderDetails.address +
          (orderDetails.apt ? ', ' + orderDetails.apt : '') +
          ', ' +
          orderDetails.city +
          ', ' +
          orderDetails.state;

      setLastOrder(order);
      setCart(freshCart());
      setHeroHiddenState(true);
      setOverlay(null);
      setConfirm(null);
      toast('Payment verified — ' + restaurant.name + ' is preparing your order!');
      return order;
    },
    [cart, location.mode, toast]
  );

  const reorderLast = useCallback((): string | null => {
    const o = lastOrder;
    const restaurant = o ? getRestaurant(o.restaurantId) : null;
    if (!o || !restaurant) {
      toast('That restaurant is no longer available.', 'error');
      return null;
    }
    const next = freshCart();
    next.restaurantId = o.restaurantId;
    next.items = o.items.map((it) => ({
      key: it.key,
      itemId: it.itemId,
      name: it.name,
      emoji: it.emoji || '🍽️',
      unitPrice: it.unitPrice,
      qty: clamp(it.qty || 1, 1, 30),
      selections: it.selections || [],
      note: it.note || '',
    }));
    setCart(next);
    toast('Your previous order was added back to the cart.');
    return o.restaurantId;
  }, [lastOrder, toast]);

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      authReady,
      catalog: CATALOG,
      location,
      browseLocation,
      savedAddresses,
      user,
      favorites,
      cart,
      lastOrder,
      filters,
      heroHidden,
      topSearchOpen,
      overlay,
      confirm,
      toasts,
      language,
      setHeroHidden,
      setLanguage,
      openTopSearch,
      closeTopSearch,
      setQuery,
      setCategory,
      setSort,
      toggleFilter,
      resetFilters,
      openLocation,
      openBrowseLocation,
      openCart,
      openItem,
      closeOverlay,
      requestConfirm,
      resolveConfirm,
      applyLocation,
      applyBrowseLocation,
      refreshLocation,
      saveAddress: saveAddressAction,
      pickCity,
      submitHeroAddress,
      toggleFavorite,
      addToCart,
      adjustQty,
      removeCartItem,
      applyPromo,
      removePromo,
      setTip,
      setCustomTip,
      signOut,
      placeOrder,
      clearCart,
      reorderLast,
      totalsFor,
      toast,
    }),
    [
      hydrated,
      authReady,
      location,
      browseLocation,
      savedAddresses,
      user,
      favorites,
      cart,
      lastOrder,
      filters,
      heroHidden,
      topSearchOpen,
      overlay,
      confirm,
      toasts,
      language,
      setHeroHidden,
      setLanguage,
      openTopSearch,
      closeTopSearch,
      setQuery,
      setCategory,
      setSort,
      toggleFilter,
      resetFilters,
      openLocation,
      openBrowseLocation,
      openCart,
      openItem,
      closeOverlay,
      requestConfirm,
      resolveConfirm,
      applyLocation,
      applyBrowseLocation,
      refreshLocation,
      saveAddressAction,
      pickCity,
      submitHeroAddress,
      toggleFavorite,
      addToCart,
      adjustQty,
      removeCartItem,
      applyPromo,
      removePromo,
      setTip,
      setCustomTip,
      signOut,
      placeOrder,
      clearCart,
      reorderLast,
      totalsFor,
      toast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
