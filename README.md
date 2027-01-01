# SomaliDash Native App (Expo)

A React Native + Expo port of the SomaliDash web app — a Somali food-delivery platform with mobile-money checkout (EVC Plus, Zaad, Sahal).

## Stack
- **Expo SDK 58**, TypeScript strict, Expo Router
- React 19.3, React Native 0.88.2
- AsyncStorage for local persistence (cart, favorites, user, last order)
- react-native-svg for icons and the tracking map
- expo-linear-gradient for cover art and payment provider cards

## Development

```bash
# Install dependencies
npm install

# Start the Expo dev server
npm start

# Run on iOS simulator (macOS only)
npm run ios

# Run on Android emulator
npm run android

# Run on web
npm run web

# Type check
npm run typecheck
```

## Project Structure

```
src/
  app/              # Expo Router screens
    index.tsx       # Home feed
    restaurant/[id].tsx  # Restaurant menu
    checkout.tsx    # 3-step checkout flow
    confirmation.tsx # Order confirmation + live tracking
    account.tsx     # User account
  components/       # Reusable UI components
    Header, Hero, RestaurantCard, Cover, Button, etc.
    checkout/       # Checkout-specific components (Steps, DetailsStep, PaymentStep, AuthorizeStep)
    Pricing.tsx     # Promo, tip, and summary components
    Sheet.tsx, ItemModal.tsx, CartSheet.tsx, LocationSheet.tsx  # Overlays
  store/
    AppContext.tsx  # Global state (cart, location, user, favorites, lastOrder)
  lib/              # Pure logic (no React)
    catalog.ts      # Restaurant filtering, sorting
    totals.ts       # Cart calculations, promo codes, tips
    payment.ts      # Payment state machine (EVC/Zaad/Sahal simulation)
    tracking.ts     # Order status, courier assignment, map route
    phone.ts        # Somali phone number formatting/validation
    checkout.ts     # Checkout validation
    location.ts     # Address/city resolution
    format.ts       # Money, date/time formatting
    storage.ts      # AsyncStorage wrapper
  data/
    catalog.ts      # Generated from web app (42 restaurants, 12 cuisines, 6 cities)
    types.ts        # TypeScript interfaces
    icon-paths.ts   # SVG sprite paths from web app
  theme.ts          # Design tokens (colors, radii, shadows)
  hooks/
    useOrderStatus.ts # Live order status timer
```

## Key Features

### Home Feed
- Location-aware restaurant feed with hero section
- Search, category chips, and filters (Offers, Under 30 min, Top rated, Free delivery, DashPass)
- Sort options (Recommended, Rating, Delivery time, Delivery fee)

### Restaurant Menu
- Menu grouped by section with sticky tabs
- Add items with optional customization (radio/checkbox groups)
- Real-time cart badge and floating "View cart" bar

### Cart & Checkout
- Cart drawer with item adjustments, promo codes, and tip selection
- 3-step checkout:
  1. **Details**: name, phone, address (or pickup), drop-off preference
  2. **Payment**: choose provider (EVC Plus, Zaad, Sahal), enter mobile money number
  3. **Authorize**: simulated handset with PIN prompt (demo PIN: `1234`)

### Order Tracking
- Live tracking with 5-stage delivery timeline (confirmed → preparing → on the way → nearby → delivered)
- Pickup orders use 4-stage timeline (confirmed → preparing → ready → picked up)
- SVG map with animated courier marker traveling the route
- Courier card with name, vehicle, rating, and trips
- Payment timeline with timestamps

### Persistence
- Cart, location, user, favorites, and last order stored in AsyncStorage
- Hydration on app start restores previous session

## Demo Data
- 42 restaurants across 6 Somali cities (Hargeisa, Mogadishu, Berbera, Borama, Burao, Bosaso)
- 12 cuisines (Somali, Pizza, Burgers, Yemeni, Ethiopian, Seafood, Grill, Juice & Smoothies, Coffee, etc.)
- All data is fictional and offline-first

## Demo Checkout
- **Payment providers**: EVC Plus (`061` prefix), Zaad (`063`), Sahal (`065`)
- **Demo PIN**: `1234`
- **Test phone numbers**: 
  - EVC Plus: `061 234 5678`
  - Zaad: `063 234 5678`
  - Sahal: `065 234 5678`
- **Promo codes**: `SOMALI10` (10% off), `FREEDEL` (free delivery), `DASH5` ($5 off $25+)

All payments, PINs, and verification are **simulated** — no real money moves.

## Design Parity
- Colors, radii, shadows, and typography ported from the web app's `css/styles.css`
- SVG icons extracted from the web app's sprite sheet
- Cover art uses `expo-linear-gradient` + emoji (replacing SVG data-URI illustrations)

## Testing
```bash
# Type check
npm run typecheck

# Unit tests (when added)
npm test
```

## Build for Production

### iOS
```bash
eas build --platform ios
```

### Android
```bash
eas build --platform android
```

### Web
```bash
npx expo export --platform web
```

## Notes
- **No Supabase/backend** this round — all state is local
- Real wallet integration, push notifications, and backend persistence are future scope
- Tracking timeline is accelerated (62s for delivery, 38s for pickup) for demo purposes
- App is not affiliated with DoorDash — it's a Somali food-delivery platform demo

## License
This is a demo/educational project. All restaurant data is fictional.
