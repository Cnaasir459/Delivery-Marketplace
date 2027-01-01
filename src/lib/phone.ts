import type { Provider } from '../data/types';

/** Digits only: 9-digit Somali national significant number, e.g. "061 234 5678" → "612345678". */
export function phoneDigits(raw: string | null | undefined): string {
  let d = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (d.startsWith('252')) d = d.slice(3);
  if (d.charAt(0) === '0') d = d.slice(1);
  return d;
}

/** Canonical display: "061 234 5678". */
export function formatSomaliPhone(raw: string): string {
  const d = phoneDigits(raw);
  if (!d) return '';
  if (d.length <= 2) return '0' + d;
  if (d.length <= 5) return '0' + d.slice(0, 2) + ' ' + d.slice(2);
  return '0' + d.slice(0, 2) + ' ' + d.slice(2, 5) + ' ' + d.slice(5, 9);
}

/**
 * Formats while typing. Accepts +252…, 00252…, 0… or plain national digits and
 * groups them as 0XX XXX XXXX. A leading 0 (or +252) is kept if typed.
 */
export function formatSomaliPhoneInput(raw: string): string {
  let d = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (d.indexOf('00252') === 0) d = d.slice(5);
  else if (d.indexOf('252') === 0) d = d.slice(3);
  let zero = false;
  if (d.charAt(0) === '0') {
    zero = true;
    d = d.slice(1);
  }
  d = d.slice(0, 9);
  if (!d) return zero ? '0' : '';
  let out = (zero ? '0' : '') + d.slice(0, 2);
  if (d.length > 2) out += ' ' + d.slice(2, 5);
  if (d.length > 5) out += ' ' + d.slice(5, 9);
  return out;
}

/** "+252 61 ••• 5678" (without the "+252 "). */
export function maskPhone(phone: string): string {
  const sig = phoneDigits(phone);
  if (sig.length < 4) return '•• ••• ••••';
  return sig.slice(0, 2) + ' ••• ' + sig.slice(-4);
}

export function phoneForProvider(providerId: string, providers: Record<string, Provider>): string {
  const pr = providers[providerId] || providers.evc;
  return '0' + pr.prefix + ' 234 5678';
}

export function isValidSomaliMobile(raw: string): boolean {
  return /^6\d{8}$/.test(phoneDigits(raw));
}

/** Returns an error message for the payment step, or '' when valid. */
export function validatePaymentPhone(provider: Provider | undefined, raw: string, providers: Record<string, Provider>, order: string[]): string {
  if (!provider) return 'Choose a mobile money provider.';
  const sig = phoneDigits(raw);
  if (!sig) return 'Enter the mobile money number linked to your ' + provider.name + ' account.';
  if (!/^6\d{8}$/.test(sig)) return 'Enter a valid Somali mobile number, e.g. 0' + provider.prefix + ' 234 5678.';
  if (sig.slice(0, 2) !== provider.prefix) {
    let other: Provider | null = null;
    order.forEach((id) => {
      if (providers[id] && providers[id].prefix === sig.slice(0, 2)) other = providers[id];
    });
    if (other) {
      const o = other as Provider;
      return 'This looks like a number for ' + o.name + ' (' + o.network + '). Switch to ' + o.name + ' or enter a 0' + provider.prefix + ' number.';
    }
    return "That prefix doesn't match " + provider.name + '. ' + provider.name + ' numbers start with 0' + provider.prefix + ', e.g. 0' + provider.prefix + ' 234 5678.';
  }
  return '';
}
