import { createClient } from "npm:@supabase/supabase-js@2";

type NotificationWebhook = {
  type: "INSERT" | "UPDATE" | "DELETE";
  table: string;
  schema: string;
  record: {
    id: string;
    user_id: string;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  };
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Configure the Supabase Database Webhook to send its service-key
  // Authorization header. JWT verification is disabled for this webhook,
  // so this explicit server-side secret check is mandatory.
  if (!serviceRoleKey || req.headers.get("authorization") !== `Bearer ${serviceRoleKey}`) {
    return json({ error: "Unauthorized webhook" }, 401);
  }

  let payload: NotificationWebhook;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid JSON payload" }, 400);
  }

  if (payload.schema !== "public" || payload.table !== "notifications" || payload.type !== "INSERT") {
    return json({ ignored: true });
  }

  const notification = payload.record;
  if (!notification?.user_id || !notification.title || !notification.body) {
    return json({ error: "Notification record is incomplete" }, 400);
  }

  const { data: tokens, error: tokenError } = await admin
    .from("push_device_tokens")
    .select("id,expo_push_token")
    .eq("user_id", notification.user_id);

  if (tokenError) return json({ error: "Could not load push tokens" }, 500);
  if (!tokens?.length) return json({ sent: 0, reason: "No registered devices" });

  const messages = tokens.map((token) => ({
    to: token.expo_push_token,
    title: notification.title,
    body: notification.body,
    sound: "default",
    priority: "high",
    channelId: "default",
    data: notification.data || {},
  }));

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (expoAccessToken) headers.Authorization = `Bearer ${expoAccessToken}`;

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers,
    body: JSON.stringify(messages),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    return json({ error: "Expo Push Service rejected the request", status: response.status }, 502);
  }

  const tickets = Array.isArray(result?.data) ? result.data : [];
  const invalidTokenIds = tickets
    .map((ticket: { status?: string; details?: { error?: string } }, index: number) =>
      ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered"
        ? tokens[index]?.id
        : null
    )
    .filter((id: string | null): id is string => Boolean(id));

  if (invalidTokenIds.length) {
    await admin.from("push_device_tokens").delete().in("id", invalidTokenIds);
  }

  return json({ sent: tickets.filter((ticket: { status?: string }) => ticket.status === "ok").length, tickets });
});
