/* Shared types for the SomaliDash demo catalog (mirrors js/data.js). */

export interface Cuisine {
  label: string;
  emoji: string;
  cover: [string, string];
  deco: string[];
}

export interface OptionChoice {
  name: string;
  price: number;
}

export interface OptionGroup {
  label: string;
  required?: boolean;
  type: 'radio' | 'checkbox';
  max?: number;
  choices: OptionChoice[];
}

export interface Offer {
  label: string;
  type: 'pct' | 'flat' | 'free_delivery';
  value?: number;
  cap?: number;
  min?: number;
}

export interface MenuItem {
  id: string;
  name: string;
  desc?: string;
  price: number;
  emoji?: string;
  popular?: boolean;
  opt?: string[];
}

export interface MenuSection {
  name: string;
  items: MenuItem[];
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  cityId: string;
  rating: number;
  reviews: number;
  distance: number;
  fee: number;
  etaMin: number;
  etaMax: number;
  price: string;
  offer: Offer | null;
  dashPass: boolean;
  address: string;
  menu: MenuSection[];
}

export interface City {
  id: string;
  name: string;
  state: string;
  zip: string;
  emoji: string;
}

export interface Town {
  id: string;
  cityId: string;
  name: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  icon: string;
  address: string;
  apt: string;
  city: string;
  state: string;
  zip: string;
  cityId: string;
}

export interface AddressSuggestion {
  address: string;
  city: string;
  state: string;
  zip: string;
  cityId: string;
}

export interface Promo {
  code: string;
  desc: string;
  type: 'pct' | 'flat' | 'free_delivery';
  value?: number;
  cap?: number;
  min?: number;
}

export interface Provider {
  id: string;
  name: string;
  network: string;
  short: string;
  color: string;
  color2: string;
  accent: string;
  ussd: string;
  prefix: string;
  merchant: string;
  mark: string;
}

export interface Catalog {
  CUISINES: Record<string, Cuisine>;
  OPTION_GROUPS: Record<string, OptionGroup>;
  CITIES: City[];
  TOWNS: Town[];
  SAVED_ADDRESSES: SavedAddress[];
  ADDRESS_SUGGESTIONS: AddressSuggestion[];
  PROMO_CODES: Record<string, Promo>;
  PROVIDERS: Record<string, Provider>;
  PROVIDER_ORDER: string[];
  RESTAURANTS: Restaurant[];
}
