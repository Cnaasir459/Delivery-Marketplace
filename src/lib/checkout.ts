import { isValidSomaliMobile } from './phone';
import { createPayment, type PaymentState } from './payment';

export interface LocationState {
  address: string;
  apt: string;
  city: string;
  town: string;
  townId: string;
  state: string;
  zip: string;
  cityId: string;
  mode: 'delivery' | 'pickup';
  label: string;
}

export interface CheckoutDetails {
  name: string;
  phone: string;
  address: string;
  apt: string;
  city: string;
  state: string;
  instructions: string;
  dropoff: 'hand' | 'leave';
}

export interface CheckoutState {
  step: 1 | 2 | 3;
  errors: Record<string, string>;
  details: CheckoutDetails;
  payment: PaymentState;
}

export function buildCheckout(userName: string, location: LocationState): CheckoutState {
  const pickup = location.mode === 'pickup';
  return {
    step: 1,
    errors: {},
    details: {
      name: userName || '',
      phone: '',
      address: pickup ? '' : location.address || '',
      apt: pickup ? '' : location.apt || '',
      city: location.city || '',
      state: location.state || '',
      instructions: '',
      dropoff: 'hand',
    },
    payment: createPayment('evc'),
  };
}

export function validateDetails(details: CheckoutDetails, pickup: boolean): Record<string, string> {
  const e: Record<string, string> = {};
  if (!details.name || details.name.trim().length < 2) e.name = 'Enter the name for this order.';
  if (!isValidSomaliMobile(details.phone)) e.phone = 'Enter a Somali mobile number, e.g. 061 234 5678.';
  if (!pickup) {
    if (!details.address || details.address.trim().length < 4) e.address = 'Enter your street address or neighborhood.';
    if (!details.city || details.city.trim().length < 2) e.city = 'Enter your city.';
    if (!details.state || details.state.trim().length < 2) e.state = 'Enter your region, e.g. Maroodi Jeex.';
  }
  return e;
}

export function formatAddress(loc: LocationState | null | undefined): string {
  if (!loc) return '';
  if (loc.address) return loc.address + ', ' + loc.city + ', ' + loc.state + (loc.zip ? ' ' + loc.zip : '');
  return loc.city + ', ' + loc.state;
}
