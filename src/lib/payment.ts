import type { Provider } from '../data/types';
import { makeTxnRef, money, nowIso } from './format';
import { phoneDigits, validatePaymentPhone } from './phone';
import type { PromoCodeMap } from './totals';

/* -------------------------------------------------------------------------- *
 *  Mobile-money payment state machine (pure functions, no timers / UI here).
 *  Wallet requests, PIN checks and verification are simulated in the browser
 *  or on the device. Demo PIN is 1234; no real money ever moves.
 * -------------------------------------------------------------------------- */

export const DEMO_PIN = '1234';
export const MAX_PIN_ATTEMPTS = 3;

export type PayPhase = 'idle' | 'prompt' | 'verifying' | 'verified' | 'failed';
export type PayFailReason = '' | 'pin' | 'declined' | 'locked';

export interface PaymentTimeline {
  requestedAt: string;
  authorizedAt: string;
  verifiedAt: string;
}

export interface PaymentState {
  provider: string;
  phone: string;
  remember: boolean;
  phase: PayPhase;
  pin: string;
  attempts: number;
  reason: PayFailReason;
  /** Incremented on every transition that invalidates in-flight timers. */
  session: number;
  txnRef: string;
  timeline: PaymentTimeline;
}

export function createPayment(provider = 'evc'): PaymentState {
  return {
    provider,
    phone: '',
    remember: true,
    phase: 'idle',
    pin: '',
    attempts: MAX_PIN_ATTEMPTS,
    reason: '',
    session: 0,
    txnRef: '',
    timeline: { requestedAt: '', authorizedAt: '', verifiedAt: '' },
  };
}

export function isBusy(p: PaymentState): boolean {
  return p.phase === 'verifying' || p.phase === 'verified';
}

/** Step 2 → step 3: fresh request with a new transaction reference. */
export function newRequest(p: PaymentState, provider: Provider, txnRef?: string): PaymentState {
  return {
    ...p,
    phase: 'idle',
    pin: '',
    attempts: MAX_PIN_ATTEMPTS,
    reason: '',
    txnRef: txnRef || makeTxnRef(provider.short || 'PAY'),
    timeline: { requestedAt: '', authorizedAt: '', verifiedAt: '' },
    session: p.session + 1,
  };
}

/** "Send payment request" on the handset: handset now shows the PIN prompt. */
export function triggerPrompt(p: PaymentState, now: string = nowIso()): PaymentState {
  if (p.phase !== 'idle') return p;
  return {
    ...p,
    phase: 'prompt',
    pin: '',
    reason: '',
    timeline: { ...p.timeline, requestedAt: now, authorizedAt: '', verifiedAt: '' },
    session: p.session + 1,
  };
}

export function addPinDigit(p: PaymentState, digit: string): PaymentState {
  if (p.phase !== 'prompt' || !/^\d$/.test(digit) || p.pin.length >= 4) return p;
  return { ...p, pin: p.pin + digit };
}

export function removePinDigit(p: PaymentState): PaymentState {
  if (p.phase !== 'prompt' || !p.pin.length) return p;
  return { ...p, pin: p.pin.slice(0, -1) };
}

export function declinePayment(p: PaymentState): PaymentState {
  if (p.phase !== 'prompt') return p;
  return { ...p, phase: 'failed', reason: 'declined', pin: '', session: p.session + 1 };
}

export type SubmitOutcome = 'short' | 'wrong' | 'locked' | 'accepted';

export interface SubmitResult {
  payment: PaymentState;
  outcome: SubmitOutcome;
}

export function submitPin(p: PaymentState, now: string = nowIso()): SubmitResult {
  if (p.phase !== 'prompt') return { payment: p, outcome: 'short' };
  if (p.pin.length !== 4) return { payment: p, outcome: 'short' };
  if (p.pin !== DEMO_PIN) {
    const attempts = Math.max(0, p.attempts - 1);
    return {
      payment: {
        ...p,
        attempts,
        phase: 'failed',
        reason: attempts > 0 ? 'pin' : 'locked',
        pin: '',
        session: p.session + 1,
      },
      outcome: attempts > 0 ? 'wrong' : 'locked',
    };
  }
  return {
    payment: {
      ...p,
      phase: 'verifying',
      pin: '',
      timeline: { ...p.timeline, authorizedAt: now },
      session: p.session + 1,
    },
    outcome: 'accepted',
  };
}

/** Network verification succeeded (called by the checkout timer after 1.5 s). */
export function markVerified(p: PaymentState, now: string = nowIso()): PaymentState {
  if (p.phase !== 'verifying') return p;
  return { ...p, phase: 'verified', timeline: { ...p.timeline, verifiedAt: now } };
}

/** Failed PIN or declined → new prompt request with the same transaction ref. */
export function retryPayment(p: PaymentState, now: string = nowIso()): PaymentState {
  if (p.phase !== 'failed' || p.attempts <= 0) return p;
  return {
    ...p,
    phase: 'prompt',
    pin: '',
    reason: '',
    timeline: { requestedAt: now, authorizedAt: '', verifiedAt: '' },
    session: p.session + 1,
  };
}

/** Back to the handset's idle "send request" state (change number / edit payment). */
export function resetToIdle(p: PaymentState): PaymentState {
  if (isBusy(p)) return p;
  return { ...p, phase: 'idle', pin: '', reason: '', session: p.session + 1 };
}

/* ------------------------------ Payment step ------------------------------ */

export function validatePayment(
  payment: PaymentState,
  providers: Record<string, Provider>,
  providerOrder: string[]
): { provider?: string; phone?: string } {
  const e: { provider?: string; phone?: string } = {};
  const prov = providers[payment.provider];
  if (!prov) {
    e.provider = 'Choose a mobile money provider.';
    return e;
  }
  const msg = validatePaymentPhone(prov, payment.phone, providers, providerOrder);
  if (msg) e.phone = msg;
  return e;
}

export function paymentLabel(p: PaymentState, providers: Record<string, Provider>): string {
  const prov = providers[p.provider] || providers.evc;
  return prov.name + ' •••• ' + (phoneDigits(p.phone).slice(-4) || '····');
}

/* ------------------------------- Cart promos ------------------------------- */

export function applyPromoCode(
  cart: { items: { unitPrice: number; qty: number }[] },
  rawCode: string,
  promos: PromoCodeMap
): { code: string | null; ok: boolean; message: string } {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { code: null, ok: false, message: 'Enter a promo code first.' };
  const promo = promos[code];
  if (!promo) {
    return { code: null, ok: false, message: `"${code}" isn't a valid promo code. Try SOMALI10, FREEDEL or DASH5.` };
  }
  const subtotal = cart.items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
  if (promo.min && subtotal < promo.min) {
    return { code: null, ok: false, message: 'Add ' + money(promo.min - subtotal) + ' more to your cart to use ' + code + '.' };
  }
  return { code, ok: true, message: 'Promo applied: ' + promo.desc };
}
