# SomaliDash push notification setup

The app and Supabase notification pipeline are implemented. Two external configuration steps remain before remote push messages can reach phones.

## 1. Link the Expo app to an EAS project

Create/link the Expo project using the Expo account that owns SomaliDash. Add its public project ID to the app's environment as:

```env
EXPO_PUBLIC_EAS_PROJECT_ID=your-eas-project-uuid
```

The same value can instead be added to `expo.extra.eas.projectId` in app configuration. Do not put Expo access tokens, Supabase service-role keys, or other secrets in this variable.

## 2. Create the Supabase Database Webhook

In the Supabase Dashboard for project `tdhjhovtzkitlmhqwtpz`:

1. Open **Database → Webhooks** and create a webhook.
2. Select table `public.notifications` and event **INSERT**.
3. Choose **Supabase Edge Functions** as the destination and select `push-notifications`.
4. Use method **POST** and content type `application/json`.
5. Add the authorization header using the Dashboard's **service key** option. Do not copy the service-role key into source code or a client app.
6. Save the webhook.

The deployed Edge Function has JWT verification disabled for webhook delivery, but it independently checks that the Authorization header matches the server-side Supabase service-role key.

## 3. Build and test on a physical device

Install the configured Expo notifications package and create a development/production build with EAS. Remote push notifications are not supported in Expo Go on Android. Sign in on the device and allow notifications; the app will register its Expo push token in `public.push_device_tokens`.

The Edge Function supports an optional `EXPO_ACCESS_TOKEN` secret if Enhanced Push Security is enabled for the Expo project. Without Enhanced Push Security, the Expo access token is not required.

## Notification events

- New order → merchant owner.
- New offered delivery → approved dashers.
- Delivery status changes → customer.

Push messages are generated from rows inserted into `public.notifications`. In-app order/delivery updates continue to use Supabase Realtime.
