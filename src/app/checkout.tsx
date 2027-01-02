import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as ExpoLocation from 'expo-location';
import type { ScrollViewInstance } from 'react-native';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthorizeStep } from '../components/checkout/AuthorizeStep';
import { DetailsStep } from '../components/checkout/DetailsStep';
import { OrderAside } from '../components/checkout/Aside';
import { PaymentStep } from '../components/checkout/PaymentStep';
import { Steps } from '../components/checkout/Steps';
import { Icon } from '../components/Icon';
import type { MapPinCoordinate } from '../components/AddressPinPicker';
import { findRestaurant } from '../lib/catalog';
import { buildCheckout, validateDetails, type CheckoutDetails, type CheckoutState } from '../lib/checkout';
import { nowIso } from '../lib/format';
import {
  DEMO_PIN,
  MAX_PIN_ATTEMPTS,
  addPinDigit,
  declinePayment,
  markVerified,
  newRequest,
  removePinDigit,
  resetToIdle,
  retryPayment,
  submitPin,
  triggerPrompt,
  validatePayment,
} from '../lib/payment';
import { maskPhone, phoneForProvider } from '../lib/phone';
import { useApp } from '../store/AppContext';
import { supabase } from '../lib/supabase';
import { C } from '../theme';

type DetailKey = keyof CheckoutDetails;

function without(obj: Record<string, string>, key: string): Record<string, string> {
  if (!(key in obj)) return obj;
  const next = { ...obj };
  delete next[key];
  return next;
}

export default function CheckoutScreen() {
  const app = useApp();
  const {
    hydrated,
    catalog,
    cart,
    location,
    user,
    totalsFor,
    placeOrder,
    clearCart,
    toast,
    closeOverlay,
    openCart,
  } = app;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 980;

  const [co, setCo] = useState<CheckoutState | null>(null);
  const [placingDemo, setPlacingDemo] = useState(false);
  const [deliveryPin, setDeliveryPin] = useState<MapPinCoordinate | null>(null);
  const [detectingPin, setDetectingPin] = useState(false);
  const autoPinAttempted = useRef(false);
  const isDemoStore = cart.restaurantId === '00000000-0000-4000-8000-000000000501';
  const coRef = useRef<CheckoutState | null>(null);
  coRef.current = co;
  const placeOrderRef = useRef(placeOrder);
  placeOrderRef.current = placeOrder;
  const placedRef = useRef<number | null>(null);
  const doneRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const restaurant = findRestaurant(catalog, cart.restaurantId);
  const hasCart = cart.items.length > 0 && !!restaurant;
  const totals = totalsFor(restaurant || null);

  const detectDeliveryPin = useCallback(async (showErrors = false) => {
    let permission = await ExpoLocation.getForegroundPermissionsAsync();
    if (permission.status !== 'granted' && permission.canAskAgain) {
      permission = await ExpoLocation.requestForegroundPermissionsAsync();
    }
    if (permission.status !== 'granted') {
      if (showErrors) {
        toast(
          permission.canAskAgain
            ? 'Allow SomaliDash to access your location, or place the delivery pin on the map.'
            : 'Enable location access for SomaliDash in iPhone Settings, then try again.',
          'error'
        );
      }
      return;
    }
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
    const { latitude, longitude } = position.coords;
    if (latitude < -2 || latitude > 12.5 || longitude < 40 || longitude > 52) {
      if (showErrors) toast('Your current location is outside the SomaliDash service area.', 'error');
      return;
    }
    setDeliveryPin((current) => current || { latitude, longitude });
  }, [toast]);

  const requestDeliveryPin = useCallback(async () => {
    if (detectingPin) return;
    setDetectingPin(true);
    try {
      await detectDeliveryPin(true);
    } catch {
      toast('Could not read your GPS location. Check location permissions and try again.', 'error');
    } finally {
      setDetectingPin(false);
    }
  }, [detectDeliveryPin, detectingPin, toast]);

  useEffect(() => {
    if (autoPinAttempted.current || (location.mode === 'pickup' && !isDemoStore) || deliveryPin) return;
    autoPinAttempted.current = true;
    void detectDeliveryPin(false).catch(() => {
      // The customer can retry from the delivery-pin section or place the pin manually.
    });
  }, [location.mode, deliveryPin, isDemoStore, detectDeliveryPin]);

  const scrollTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });

  // Build the checkout state once hydrated, when there is a cart.
  useEffect(() => {
    if (!hydrated || co || doneRef.current) return;
    if (!hasCart) return;
    const checkoutLocation = isDemoStore ? { ...location, mode: 'delivery' as const } : location;
    const initial = buildCheckout(user ? user.name : '', checkoutLocation);
    if (isDemoStore && !initial.details.address) initial.details.address = [location.town, location.city].filter(Boolean).join(', ');
    initial.details.phone = user?.phone || '';
    setCo(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, hasCart, co, user, location]);

  // No cart (or unknown restaurant) → back to the feed, unless we just placed the order.
  useEffect(() => {
    if (!hydrated || doneRef.current) return;
    if (!hasCart) router.replace('/');
  }, [hydrated, hasCart]);

  // Accepted PIN → "verifying" → verified after 1.5 s (simulated network round-trip).
  useEffect(() => {
    if (!co || co.payment.phase !== 'verifying') return;
    const session = co.payment.session;
    const t = setTimeout(() => {
      setCo((prev) =>
        prev && prev.payment.session === session && prev.payment.phase === 'verifying'
          ? { ...prev, payment: markVerified(prev.payment, nowIso()) }
          : prev
      );
    }, 1500);
    return () => clearTimeout(t);
  }, [co]);

  // Verified → place the order after a short beat and go to the confirmation screen.
  useEffect(() => {
    if (!co || co.payment.phase !== 'verified') return;
    const session = co.payment.session;
    if (placedRef.current === session) return;
    placedRef.current = session;
    const t = setTimeout(async () => {
      const cur = coRef.current;
      if (!cur || cur.payment.session !== session || cur.payment.phase !== 'verified') return;

      if (isDemoStore) {
        setPlacingDemo(true);
        const { data, error } = await supabase.rpc('create_demo_order', {
          p_items: cart.items.map((item) => ({ menu_item_id: item.itemId, quantity: item.qty })),
          p_delivery_address: [cur.details.address, cur.details.apt].filter(Boolean).join(', '),
          p_delivery_city: (cur.details.city || location.city).split(',')[0].trim(),
          p_delivery_town: location.town || null,
          p_delivery_region: cur.details.state || location.state || null,
          p_delivery_latitude: deliveryPin?.latitude ?? null,
          p_delivery_longitude: deliveryPin?.longitude ?? null,
          p_customer_note: cur.details.instructions || null,
        });
        setPlacingDemo(false);

        if (error || !data?.order_id) {
          placedRef.current = null;
          toast(error?.message || 'Could not send the demo order to the dasher queue.', 'error');
          setCo((previous) => previous ? { ...previous, payment: resetToIdle(previous.payment) } : previous);
          return;
        }

        clearCart();
        doneRef.current = true;
        setCo(null);
        toast('Demo order sent to the dasher test queue. No payment was processed.');
        router.replace({ pathname: '/(customer)/order/[id]' as any, params: { id: String(data.order_id) } });
        return;
      }

      const order = placeOrderRef.current(cur.details, cur.payment);
      if (!order) return;
      doneRef.current = true;
      setCo(null);
      router.replace('/confirmation');
    }, 900);
    return () => clearTimeout(t);
  }, [co, isDemoStore, cart.items, location.city, location.town, location.state, deliveryPin, toast, clearCart]);

  const step = co ? co.step : 1;
  const busy = placingDemo || (step === 3 && !!co && (co.payment.phase === 'verifying' || co.payment.phase === 'verified'));

  const goBack = useCallback(() => {
    const cur = coRef.current;
    if (!cur || placingDemo || cur.payment.phase === 'verifying' || cur.payment.phase === 'verified') return;
    if (cur.step > 1) {
      setCo({
        ...cur,
        step: (cur.step - 1) as 1 | 2,
        errors: {},
        payment: cur.step === 3 ? resetToIdle(cur.payment) : cur.payment,
      });
      scrollTop();
      return;
    }
    // Back to cart: restore the restaurant menu underneath and reopen the cart sheet.
    setCo(null);
    closeOverlay();
    if (router.canGoBack()) router.back();
    else router.replace('/');
    setTimeout(() => openCart(), 60);
  }, [closeOverlay, openCart, placingDemo]);

  const updateDetails = (key: DetailKey, value: string) => {
    if (key === 'address' || key === 'city' || key === 'state') setDeliveryPin(null);
    setCo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        details: { ...prev.details, [key]: key === 'state' ? value.replace(/\s+/g, ' ').slice(0, 40) : value },
        errors: without(prev.errors, key),
      };
    });
  };

  const setDropoff = (value: 'hand' | 'leave') => {
    setCo((prev) => (prev ? { ...prev, details: { ...prev.details, dropoff: value } } : prev));
  };

  const autofill = (which: number) => {
    const cur = coRef.current;
    if (!cur) return;
    if (which === 1) {
      const pickup = cur.details.address === '' && location.mode === 'pickup';
      const d: CheckoutDetails = {
        ...cur.details,
        name: user ? user.name : 'Amina Hassan',
        phone: '061 234 5678',
      };
      if (!pickup) {
        d.address = location.address || 'Road 1, Jigjiga Yar';
        d.apt = location.apt || 'Apt 4';
        d.city = location.city || 'Hargeisa';
        d.state = location.state || 'Maroodi Jeex';
        d.instructions = 'Call when you arrive at the gate, please.';
        d.dropoff = 'hand';
      }
      setDeliveryPin(null);
      setCo({ ...cur, details: d, errors: {} });
      toast('Demo details filled in.');
    } else if (which === 2) {
      setCo({
        ...cur,
        errors: {},
        payment: {
          ...cur.payment,
          provider: 'evc',
          phone: phoneForProvider('evc', catalog.PROVIDERS),
          remember: true,
        },
      });
      toast('Demo EVC Plus number filled in — continue, then use PIN ' + DEMO_PIN + '.');
    }
  };

  const next = async () => {
    const cur = coRef.current;
    if (!cur || cur.payment.phase === 'verifying' || cur.payment.phase === 'verified') return;
    if (cur.step === 1) {
      const pickup = isDemoStore ? false : location.mode === 'pickup';
      const e = validateDetails(cur.details, pickup);
      if (Object.keys(e).length) {
        setCo({ ...cur, errors: e });
        toast('Please fix the highlighted fields.', 'error');
        return;
      }
      if (!pickup && !deliveryPin) {
        toast('We could not detect your location. Tap the map to place your delivery pin before continuing.', 'error');
        return;
      }
      // Never run the local PIN simulator for a live merchant store. Until a
      // provider integration confirms real payment server-side, live checkout
      // must remain unavailable rather than creating a falsely-paid order.
      if (!isDemoStore) {
        toast('Live mobile-money payments are not connected yet. Ordering is disabled for this store until real payment verification is available.', 'error');
        return;
      }
      if (isDemoStore) {
        if (placingDemo) return;
        setPlacingDemo(true);
        const { data, error } = await supabase.rpc('create_demo_order', {
          p_items: cart.items.map((item) => ({ menu_item_id: item.itemId, quantity: item.qty })),
          p_delivery_address: [cur.details.address, cur.details.apt].filter(Boolean).join(', '),
          p_delivery_city: cur.details.city || location.city,
          p_delivery_town: location.town || null,
          p_delivery_region: cur.details.state || location.state,
          p_delivery_latitude: deliveryPin?.latitude ?? null,
          p_delivery_longitude: deliveryPin?.longitude ?? null,
          p_customer_note: cur.details.instructions || null,
        });
        setPlacingDemo(false);
        if (error) {
          toast(error.message || 'Could not place the demo order.', 'error');
          return;
        }
        const created = data as { order_id?: string } | null;
        if (!created?.order_id) {
          toast('The order service returned no order ID. Please retry.', 'error');
          return;
        }
        clearCart();
        closeOverlay();
        router.replace({ pathname: '/(customer)/order/[id]' as any, params: { id: created.order_id } });
        return;
      }
      setCo({ ...cur, step: 2, errors: {} });
      scrollTop();
      return;
    }
    if (cur.step === 2) {
      const e = validatePayment(cur.payment, catalog.PROVIDERS, catalog.PROVIDER_ORDER);
      if (Object.keys(e).length) {
        setCo({ ...cur, errors: e });
        toast('Please check your mobile money details.', 'error');
        return;
      }
      const prov = catalog.PROVIDERS[cur.payment.provider] || catalog.PROVIDERS.evc;
      placedRef.current = null;
      setCo({ ...cur, step: 3, errors: {}, payment: newRequest(cur.payment, prov) });
      scrollTop();
      return;
    }
    if (cur.step === 3 && cur.payment.phase === 'prompt') submit();
  };

  const submit = () => {
    const cur = coRef.current;
    if (!cur || cur.step !== 3) return;
    const res = submitPin(cur.payment, nowIso());
    if (res.outcome === 'short') {
      toast('Enter your 4-digit PIN on the handset.', 'error');
      return;
    }
    if (res.outcome === 'wrong' || res.outcome === 'locked') {
      setCo({ ...cur, payment: res.payment });
      toast(
        res.outcome === 'wrong'
          ? 'Incorrect PIN — ' + res.payment.attempts + ' ' + (res.payment.attempts === 1 ? 'attempt' : 'attempts') + ' left.'
          : 'Too many incorrect PIN attempts.',
        'error'
      );
      return;
    }
    setCo({ ...cur, payment: res.payment });
  };

  const onKey = (digit: string) => {
    setCo((prev) => (prev && prev.step === 3 ? { ...prev, payment: addPinDigit(prev.payment, digit) } : prev));
  };
  const onDelete = () => {
    setCo((prev) => (prev && prev.step === 3 ? { ...prev, payment: removePinDigit(prev.payment) } : prev));
  };
  const onDecline = () => {
    const cur = coRef.current;
    if (!cur || cur.payment.phase !== 'prompt') return;
    setCo({ ...cur, payment: declinePayment(cur.payment) });
    toast('Payment request declined. No money was moved.', 'error');
  };
  const onTrigger = () => {
    const cur = coRef.current;
    if (!cur || cur.step !== 3 || cur.payment.phase !== 'idle') return;
    const payment = triggerPrompt(cur.payment, nowIso());
    setCo({ ...cur, payment });
    toast('Payment request sent to +252 ' + maskPhone(payment.phone) + '. Enter your PIN to approve.');
  };
  const onRetry = () => {
    const cur = coRef.current;
    if (!cur || cur.payment.phase !== 'failed' || cur.payment.attempts <= 0) return;
    const payment = retryPayment(cur.payment, nowIso());
    setCo({ ...cur, payment });
    toast('New payment request sent to +252 ' + maskPhone(payment.phone) + '.');
  };
  const onChangeNumber = () => {
    const cur = coRef.current;
    if (!cur || cur.payment.phase === 'verifying' || cur.payment.phase === 'verified') return;
    setCo({ ...cur, step: 2, errors: {}, payment: resetToIdle({ ...cur.payment, pin: '', reason: '' }) });
    scrollTop();
  };

  // Physical keyboard on web: digits / Backspace / Enter drive the PIN pad.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!co || co.step !== 3 || co.payment.phase !== 'prompt') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        onKey(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        onDelete();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [co && co.step, co && co.payment.phase]);

  if (!hydrated || !co || !restaurant) {
    return (
      <View style={[styles.root, styles.center]}>
        {hydrated && !hasCart ? (
          <>
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.emptyText}>Add something delicious before heading to checkout.</Text>
          </>
        ) : (
          <ActivityIndicator color={C.red} />
        )}
      </View>
    );
  }

  const pickup = isDemoStore ? false : location.mode === 'pickup';
  const prov = catalog.PROVIDERS[co.payment.provider] || catalog.PROVIDERS.evc;
  const backLabel = step === 2 || step === 3 ? 'Back' : 'Back to cart';

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.shell, { paddingTop: insets.top + 8 }]}>
        <View style={styles.top}>
          <Pressable
            testID="checkout-top-back"
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            disabled={busy}
            onPress={goBack}
            hitSlop={6}
            style={[styles.backLink, busy && { opacity: 0.4 }]}
          >
            <Icon name="arrow-left" size={18} color={C.ink} />
            <Text style={styles.backText}>{backLabel}</Text>
          </Pressable>
          <View style={styles.secureBadge}>
            <Icon name="shield" size={15} color={C.muted} />
            <Text style={styles.secureText}>
              {isDemoStore ? 'Demo test order — no payment will be taken' : 'Demo checkout — EVC Plus, Zaad & Sahal are simulated; no real money moves'}
            </Text>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + 92, maxWidth: wide ? 1220 : 760 },
            !wide && { paddingHorizontal: 14, paddingTop: 10 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.grid, wide && { flexDirection: 'row', alignItems: 'flex-start', gap: 24 }]}>
            <View style={[styles.card, wide ? { flex: 1.45 } : { marginBottom: 18 }]} testID="co-card">
              <Steps step={step} />
              {step === 1 ? (
                <DetailsStep
                  details={co.details}
                  errors={co.errors}
                  pickup={pickup}
                  restaurant={restaurant}
                  onChange={updateDetails}
                  onDropoff={setDropoff}
                  deliveryPin={deliveryPin}
                  onDeliveryPinChange={setDeliveryPin}
                  onDetectLocation={() => void requestDeliveryPin()}
                  detectingLocation={detectingPin}
                  onAutofill={() => autofill(1)}
                  onNext={next}
                  onBack={goBack}
                  nextLabel={isDemoStore ? (placingDemo ? 'Placing test order…' : 'Place test order') : 'Continue to payment'}
                />
              ) : step === 2 ? (
                <PaymentStep
                  payment={co.payment}
                  errors={co.errors}
                  providers={catalog.PROVIDERS}
                  providerOrder={catalog.PROVIDER_ORDER}
                  totals={totals}
                  onPickProvider={(id) => {
                    setCo((prev) => {
                      if (!prev || prev.step !== 2 || prev.payment.provider === id || !catalog.PROVIDERS[id]) return prev;
                      const errors = { ...prev.errors };
                      delete errors.phone;
                      delete errors.provider;
                      return { ...prev, errors, payment: { ...prev.payment, provider: id } };
                    });
                  }}
                  onPhoneChange={(raw) =>
                    setCo((prev) =>
                      prev
                        ? { ...prev, errors: without(prev.errors, 'phone'), payment: { ...prev.payment, phone: raw } }
                        : prev
                    )
                  }
                  onRemember={(value) =>
                    setCo((prev) => (prev ? { ...prev, payment: { ...prev.payment, remember: value } } : prev))
                  }
                  onAutofill={() => autofill(2)}
                  onBack={goBack}
                  onNext={next}
                />
              ) : (
                <AuthorizeStep
                  payment={co.payment}
                  provider={prov}
                  total={totals.total}
                  restaurantName={restaurant.name}
                  onTrigger={onTrigger}
                  onKey={onKey}
                  onDelete={onDelete}
                  onSubmit={submit}
                  onDecline={onDecline}
                  onRetry={onRetry}
                  onChangeNumber={onChangeNumber}
                />
              )}
            </View>

            <OrderAside
              restaurant={restaurant}
              totals={totals}
              style={wide ? { width: 360, flexShrink: 0 } : { marginBottom: 12 }}
            />
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bgSofter },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { fontSize: 20, fontWeight: '900', color: C.ink, marginBottom: 6 },
  emptyText: { fontSize: 14.5, color: C.muted, textAlign: 'center' },
  shell: { flex: 1, width: '100%', maxWidth: 1300, alignSelf: 'center' },
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: C.white,
    borderBottomWidth: 1,
    borderBottomColor: C.line2,
  },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 4 },
  backText: { fontSize: 14, fontWeight: '800', color: C.ink },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.bgSoft,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 12,
    flexShrink: 1,
    maxWidth: '100%',
  },
  secureText: { fontSize: 12, color: C.muted, fontWeight: '600', flexShrink: 1, lineHeight: 16 },
  scroll: { width: '100%', alignSelf: 'center', paddingHorizontal: 22, paddingTop: 6 },
  grid: {},
  card: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
});
