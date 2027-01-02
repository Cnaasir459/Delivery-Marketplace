# Dhaqso

Dhaqso is a native, multi-category marketplace and local delivery platform being built for Somalia. The product has separate customer, merchant, dasher, and admin experiences.

**Project status: active development — not production-ready.** The current Supabase project is a test environment. Do not treat demo orders, sample catalogue data, or simulated payment screens as real transactions.

## Product scope

- **Marketplace:** food and restaurants, groceries, electronics and phones, fashion, pharmacy and health, beauty, home and kitchen, general stores, courier services, books, automotive, and hardware.
- **Initial service area:** Mogadishu, Afgooye, and Wanlaweyn.
- **Currency:** USD.
- **Customer accounts:** standard customer registration is immediate.
- **Merchant and dasher accounts:** require an application and admin approval.
- **Delivery:** assigned dasher workflows, delivery status updates, customer delivery PIN, and live location tracking.
- **Merchant operations:** store dashboard, order queue, product catalogue, availability controls, and shop map pin.
- **Admin operations:** partner application review, identity-document previews, account management, and platform overview.

The database has marketplace categories seeded, but the customer-facing catalogue and fulfilment flows still need to be fully database-driven across every category. Do not advertise all categories as operational until real stores and products have been onboarded and tested.

## Technology

- Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router
- Supabase Auth, Postgres, Row Level Security, Storage, Realtime, and Edge Functions
- MapLibre Native with OpenFreeMap map tiles
- Expo Location and TaskManager for dasher location sharing
- Expo Notifications for push registration and dispatch
- AsyncStorage for local preferences and cart state

## Local development

Install dependencies:

```bash
npm install
```

Configure the public Supabase client values in your local environment:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Never put a Supabase service-role key, secret API key, or provider credential in the mobile app or an `EXPO_PUBLIC_*` variable.

Run the app and checks:

```bash
npx expo start
npm run typecheck
npm test
```

A native development build is required for MapLibre and native location functionality. Expo Go does not include the MapLibre native module.

## Backend and operational notes

- Supabase migrations are in `supabase/migrations/`.
- Private partner identity images are stored in the private `identity-documents` bucket. Admin previews use short-lived signed URLs.
- The dasher app shares location only for active deliveries, subject to the user granting the required location permissions.
- OpenFreeMap tiles and the public Valhalla demo routing service are useful for development, but they do not provide a production SLA. Select a reliable routing and map provider before launch.
- Push notifications require valid Expo push configuration and device testing.
- Merchant accounts must be approved and linked to a store before the merchant workspace can be exercised with a real merchant identity.

## AI assistant

Dhaqso AI is served by the Supabase `dhaqso-ai` Edge Function and the NVIDIA-hosted model. The mobile app never stores the NVIDIA credential. Customer, approved merchant, and approved dasher tasks are role-gated on the server. The chat supports English and Somali, keeps recent history locally on the device, and is designed for short, focused answers. Provider availability and response quality must be verified with authenticated iOS and Android device tests.

## Privacy and account controls

- Use only the account information needed to operate the marketplace and delivery workflows.
- Never send passwords, one-time codes, identity documents, or payment credentials to the AI assistant.
- Partner identity documents are stored in a private bucket and access is restricted to authorized administrator workflows.
- Account deletion must be performed through the authenticated server-side account-management flow; approved partner identity records may be retained where required for audit, fraud prevention, or legal obligations. Publish a jurisdiction-reviewed privacy policy and retention schedule before public launch.

## Payments: not integrated

**No live EVC Plus, Zaad, or Sahal payment verification is currently connected.** The mobile-money handset/PIN flow in the legacy UI is a simulator, not a provider transaction. It must never be used to claim that money was collected.

The temporary Dhaqso Demo Kitchen flow creates a test order for delivery workflow testing and explicitly takes no payment. Live merchant stores remain in preview until a real provider integration can verify payment server-side. Merchant revenue and payout figures must not be represented as settled funds.

Before enabling live payments, complete provider onboarding and obtain the supported API, webhook, reconciliation, refund, and settlement requirements. Keep payment records and merchant/dasher/platform ledger entries auditable.

## Production readiness checklist

- Publish a clear privacy policy, terms of service, support contact, and account-deletion instructions before store submission.
- Verify Google/Apple OAuth role selection, new-account application creation, existing-account role transitions, and rejected/pending/approved routing.
- Verify English/Somali preferences persist and all primary account screens are localized.
- Test AI latency, short answers, language selection, error states, and privacy filtering against the live NVIDIA endpoint.

- Finish database-driven catalogue and checkout for all supported marketplace categories.
- Complete and independently test real mobile-money payment verification and settlement.
- Onboard real merchants, verify stores and pickup coordinates, and load real product inventory.
- Test customer, merchant, dasher, and admin permissions with separate accounts.
- Review Supabase RLS, Storage access, security-definer functions, and database advisors.
- Validate delivery routing, location permissions, background tracking, and push notifications on physical iOS and Android devices.
- Add operational monitoring, customer support, cancellation/refund handling, and production incident procedures.

## Repository structure

```
src/
  app/          Expo Router screens for customer, merchant, dasher, and admin
  components/   Shared UI, maps, overlays, and role navigation
  data/         Legacy food catalogue and shared types
  lib/          Supabase client, auth, location, checkout, and domain logic
  store/        App-level state and cart
  theme.ts      Design tokens
supabase/
  functions/    Edge Functions
  migrations/   Database schema, policies, and workflow functions
tests/          Unit tests
```
