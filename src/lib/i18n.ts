export type Language = 'en' | 'so';

const translations = {
  home: { en: 'Home', so: 'Hoyga' },
  search: { en: 'Search', so: 'Raadi' },
  saved: { en: 'Saved', so: 'Kaydsan' },
  account: { en: 'Account', so: 'Akoonka' },
  cart: { en: 'Cart', so: 'Dambiil' },
  location: { en: 'Location', so: 'Goobta' },
  chooseCity: { en: 'Choose your city', so: 'Dooro magaaladaada' },
  explore: { en: 'Explore categories', so: 'Baadh qaybaha' },
  restaurants: { en: 'Restaurants near you', so: 'Makhaayadaha kuu dhow' },
  savedSpots: { en: 'Your saved spots', so: 'Meelaha aad kaydsatay' },
  signIn: { en: 'Sign in to continue', so: 'Gali akoonkaaga si aad u sii wadato' },
  realName: { en: 'Real full name', so: 'Magacaaga dhabta ah' },
  email: { en: 'Email address', so: 'Cinwaanka email-ka' },
  phone: { en: 'Somali phone number', so: 'Lambarka taleefanka Soomaaliyeed' },
  sendSms: { en: 'Send SMS code', so: 'Dir koodhka SMS' },
  verify: { en: 'Verify & continue', so: 'Xaqiiji oo sii wad' },
  settings: { en: 'App settings', so: 'Hagaajinta app-ka' },
  language: { en: 'Language', so: 'Luqadda' },
  checkout: { en: 'Checkout', so: 'Bixinta' },
  back: { en: 'Back', so: 'Dib u noqo' },
  menu: { en: 'Menu', so: 'Menu' },
  add: { en: 'Add', so: 'Ku dar' },
  orderConfirmed: { en: 'Order confirmed', so: 'Dalabka waa la xaqiijiyey' },
  backToRestaurants: { en: 'Back to restaurants', so: 'Ku noqo makhaayadaha' },
  confirmLocation: { en: 'Use this location', so: 'Isticmaal goobtan' },
  dashboard: { en: 'Dashboard', so: 'Bilowga' },
  orders: { en: 'Orders', so: 'Dalabka' },
  products: { en: 'Products', so: 'Mashruuro' },
  analytics: { en: 'Analytics', so: 'Analytics' },
  customers: { en: 'Customers', so: 'Meesheersiyada' },
  dashers: { en: 'Dashers', so: 'Waaliba' },
  earnings: { en: 'Earnings', so: 'Kaafilanka' },
  deliveries: { en: 'Deliveries', so: 'Walaalayda' },
  profile: { en: 'Profile', so: 'Profayla' },
  overview: { en: 'Overview', so: 'Bilowga' },
  merchants: { en: 'Merchants', so: 'Walaalada' },
} as const;

export function t(language: Language, key: keyof typeof translations): string {
  return translations[key][language];
}
