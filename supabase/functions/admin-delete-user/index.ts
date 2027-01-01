import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return respond(405, { ok: false, message: 'Method not allowed.' });

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return respond(401, { ok: false, message: 'Sign in as an administrator first.' });

  const projectUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const secretMapRaw = Deno.env.get('SUPABASE_SECRET_KEYS');
  let secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (secretMapRaw) {
    try {
      const secretMap = JSON.parse(secretMapRaw);
      secretKey = secretMap.default || secretKey;
    } catch {
      return respond(500, { ok: false, message: 'The server secret configuration is invalid.' });
    }
  }
  if (!projectUrl || !anonKey || !secretKey) return respond(500, { ok: false, message: 'The account management service is not configured.' });

  const userClient = createClient(projectUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerResult, error: callerError } = await userClient.auth.getUser();
  if (callerError || !callerResult.user) return respond(401, { ok: false, message: 'Your administrator session is invalid or expired.' });

  const adminClient = createClient(projectUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerProfile, error: callerProfileError } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', callerResult.user.id)
    .maybeSingle();
  if (callerProfileError || callerProfile?.role !== 'admin') return respond(403, { ok: false, message: 'Administrator access is required.' });

  let body: { targetUserId?: string };
  try {
    body = await request.json();
  } catch {
    return respond(400, { ok: false, message: 'A valid target account is required.' });
  }
  const targetUserId = body.targetUserId || '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) {
    return respond(400, { ok: false, message: 'The target account ID is invalid.' });
  }
  if (targetUserId === callerResult.user.id) return respond(400, { ok: false, message: 'You cannot delete your own administrator account.' });

  const { data: targetAuth, error: targetAuthError } = await adminClient.auth.admin.getUserById(targetUserId);
  if (targetAuthError || !targetAuth.user) return respond(404, { ok: false, message: 'This account no longer exists.' });

  const { data: targetProfile } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', targetUserId)
    .maybeSingle();
  if (targetProfile?.role === 'admin') return respond(403, { ok: false, message: 'Administrator accounts are protected from deletion.' });

  const { data: dasherProfile } = await adminClient.from('dasher_profiles').select('id').eq('user_id', targetUserId).maybeSingle();
  const { data: merchantProfile } = await adminClient.from('merchant_profiles').select('id').eq('user_id', targetUserId).maybeSingle();
  const dasherIds = dasherProfile?.id ? [dasherProfile.id] : [];
  const merchantIds = merchantProfile?.id ? [merchantProfile.id] : [];

  const [ordersResult, storesResult, deliveriesResult, dasherPayoutsResult, merchantPayoutsResult, directPayoutsResult] = await Promise.all([
    adminClient.from('orders').select('id', { count: 'exact', head: true }).eq('customer_id', targetUserId),
    adminClient.from('stores').select('id', { count: 'exact', head: true }).eq('owner_id', targetUserId),
    dasherIds.length ? adminClient.from('deliveries').select('id', { count: 'exact', head: true }).in('dasher_id', dasherIds) : Promise.resolve({ count: 0, error: null }),
    dasherIds.length ? adminClient.from('payouts').select('id', { count: 'exact', head: true }).eq('recipient_type', 'dasher').in('recipient_id', dasherIds) : Promise.resolve({ count: 0, error: null }),
    merchantIds.length ? adminClient.from('payouts').select('id', { count: 'exact', head: true }).eq('recipient_type', 'merchant').in('recipient_id', merchantIds) : Promise.resolve({ count: 0, error: null }),
    adminClient.from('payouts').select('id', { count: 'exact', head: true }).eq('recipient_id', targetUserId),
  ]);

  const queryErrors = [ordersResult.error, storesResult.error, deliveriesResult.error, dasherPayoutsResult.error, merchantPayoutsResult.error, directPayoutsResult.error].filter(Boolean);
  if (queryErrors.length) return respond(500, { ok: false, message: 'Could not verify linked business history. No account was deleted.' });

  const blockers = {
    orders: ordersResult.count || 0,
    stores: storesResult.count || 0,
    deliveries: deliveriesResult.count || 0,
    payouts: (dasherPayoutsResult.count || 0) + (merchantPayoutsResult.count || 0) + (directPayoutsResult.count || 0),
  };
  if (Object.values(blockers).some((count) => count > 0)) {
    return respond(409, {
      ok: false,
      message: 'Permanent deletion is blocked because this account has linked order, store, delivery or payout history. Suspend the account instead to preserve marketplace records.',
      blockingRecords: blockers,
    });
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetUserId);
  if (deleteError) return respond(500, { ok: false, message: deleteError.message || 'Supabase could not delete this account.' });

  await adminClient.from('admin_audit_logs').insert({
    admin_user_id: callerResult.user.id,
    action: 'user_deleted',
    target_user_id: null,
    target_resource: 'user',
    details: { deleted_user_id: targetUserId, role: targetProfile?.role || 'unknown', source: 'admin_center' },
  });

  return respond(200, { ok: true, message: 'Account deleted.' });
});