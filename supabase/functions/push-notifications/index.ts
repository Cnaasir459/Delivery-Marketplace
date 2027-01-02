import { createClient } from "npm:@supabase/supabase-js@2";

type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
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

  let notificationId: string;
  try {
    const payload = await req.json();
    notificationId = payload?.notification_id;
  } catch {
    return json({ error: "Invalid JSON payload" }, 400);
  }

  if (typeof notificationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
    return json({ error: "A valid notification_id is required" }, 400);
  }

  // Never trust title, body, recipient, or routing data supplied by the caller.
  // The only accepted payload is an ID of a notification already stored in this
  // project's database. The service key remains exclusively in Edge Function env.
  const { data: notification, error: notificationError } = await admin
    .from("notifications")
    .select("id,user_id,title,body,data")
    .eq("id", notificationId)
    .maybeSingle();

  if (notificationError) return json({ error: "Could not load notification" }, 500);
  if (!notification) return json({ error: "Notification not found" }, 404);

  const row = notification as NotificationRow;
  const { data: tokens, error: tokenError } = await admin
    .from("push_device_tokens")
    .select("id,expo_push_token")
    .eq("user_id", row.user_id);

  if (tokenError) return json({ error: "Could not load push tokens" }, 500);

  const { error: claimError } = await admin
    .from("push_notification_attempts")
    .insert({
      notification_id: row.id,
      status: tokens?.length ? "processing" : "no_devices",
      attempted_at: new Date().toISOString(),
    });

  if (claimError) {
    if (claimError.code === "23505") return json({ duplicate: true, sent: 0 });
    return json({ error: "Could not claim notification delivery" }, 500);
  }

  if (!tokens?.length) return json({ sent: 0, reason: "No registered devices" });

  const messages = tokens.map((token) => ({
    to: token.expo_push_token,
    title: row.title,
    body: row.body,
    sound: "default",
    priority: "high",
    channelId: "default",
    data: row.data || {},
  }));

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (expoAccessToken) headers.Authorization = `Bearer ${expoAccessToken}`;

  let response: Response;
  let result: any;
  try {
    response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers,
      body: JSON.stringify(messages),
    });
    result = await response.json().catch(() => ({}));
  } catch (error) {
    await admin.from("push_notification_attempts").update({
      status: "failed",
      error_message: String(error).slice(0, 1000),
    }).eq("notification_id", row.id);
    return json({ error: "Expo Push Service request failed" }, 502);
  }

  if (!response.ok) {
    await admin.from("push_notification_attempts").update({
      status: "failed",
      error_message: `Expo Push Service returned HTTP ${response.status}`,
    }).eq("notification_id", row.id);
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

  const sent = tickets.filter((ticket: { status?: string }) => ticket.status === "ok").length;
  await admin.from("push_notification_attempts").update({
    status: sent > 0 ? "sent" : "failed",
    sent_count: sent,
    expo_response: result,
    sent_at: sent > 0 ? new Date().toISOString() : null,
  }).eq("notification_id", row.id);

  return json({ sent, tickets });
});
