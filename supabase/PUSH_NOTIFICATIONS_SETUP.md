# SomaliDash push notification setup

The database now dispatches each new `public.notifications` row automatically through `pg_net` to the deployed `push-notifications` Edge Function. No separate Dashboard Database Webhook is required. The function accepts only IDs of notification rows that already exist in this Supabase project; notification content and recipient are loaded server-side.

## 1. Link the Expo app to an EAS project

The remaining remote-push prerequisite is a real EAS project ID. Run `eas init` from the mobile app project using the Expo account that owns the app. This creates or links the Expo project and adds `extra.eas.projectId` to the app configuration. Alternatively set:

```env
EXPO_PUBLIC_EAS_PROJECT_ID=your-eas-project-uuid
```

Do not put Expo access tokens, Supabase service-role keys, or other secrets in this variable.

## 3. Build and test on a physical device

Install the configured Expo notifications package and create a development/production build with EAS. Remote push notifications are not supported in Expo Go on Android. Sign in on the device and allow notifications; the app will register its Expo push token in `public.push_device_tokens`.

The Edge Function supports an optional `EXPO_ACCESS_TOKEN` secret if Enhanced Push Security is enabled for the Expo project. Without Enhanced Push Security, the Expo access token is not required.

## Notification events

- New order → merchant owner.
- New offered delivery → approved dashers.
- Delivery status changes → customer.

Push messages are generated from rows inserted into `public.notifications`. In-app order/delivery updates continue to use Supabase Realtime.
