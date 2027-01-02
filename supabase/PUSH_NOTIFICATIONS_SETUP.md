# SomaliDash push notification setup

The database now dispatches each new `public.notifications` row automatically through `pg_net` to the deployed `push-notifications` Edge Function. No separate Dashboard Database Webhook is required. The function accepts only IDs of notification rows that already exist in this Supabase project; notification content and recipient are loaded server-side.

## 1. Link the Expo app to an EAS project

The remaining remote-push prerequisite is a real EAS project ID. Run `eas init` from the mobile app project using the Expo account that owns the app. This creates or links the Expo project and adds `extra.eas.projectId` to the app configuration. For the GitHub Actions IPA workflow, add a **repository Actions variable** named `EAS_PROJECT_ID` with that UUID in [Repository Variables](https://github.com/Cnaasir459/Somali-Dash/settings/variables/actions). The workflow passes it into the iOS JavaScript bundle as `EXPO_PUBLIC_EAS_PROJECT_ID`. This is a public project identifier, not a secret.

For local builds, set:

```env
EXPO_PUBLIC_EAS_PROJECT_ID=your-eas-project-uuid
```

Do not put Expo access tokens, Supabase service-role keys, or other secrets in this variable.

## 2. Build and test on a physical device

The repository includes development, preview, and production profiles in `eas.json`. Run `npx eas-cli@latest init` to link the EAS project, then build a development client with `npx eas-cli@latest build --profile development --platform ios` (or `android`). Remote push notifications and background location require a development/production build; Expo Go is not sufficient. On the physical device, sign in and allow notifications and Always location access when delivering. The app registers its Expo push token in `public.push_device_tokens`.

The Edge Function supports an optional `EXPO_ACCESS_TOKEN` secret if Enhanced Push Security is enabled for the Expo project. Without Enhanced Push Security, the Expo access token is not required.

## 3. Notification events

- New order → merchant owner.
- New offered delivery → approved dashers.
- Delivery status changes → customer.

Push messages are generated from rows inserted into `public.notifications`. In-app order/delivery updates continue to use Supabase Realtime.
