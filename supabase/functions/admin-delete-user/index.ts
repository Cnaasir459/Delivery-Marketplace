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

function identityPaths(applicationData: unknown, userId: string): string[] {
  if (!applicationData || typeof applicationData !== 'object') return [];
  const docs = (applicationData as Record<string, unknown>).identity_documents;
  if (!docs || typeof docs !== 'object') return [];
  const record = docs as Record<string, unknown>;
  return ['front_path', 'back_path']
    .map((key) => record[key])
    .filter((path): path is string => typeof path === 'string'
      && path.startsWith(userId + '/')
      && !path.includes('..'));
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
    .select('role,is_active')
    .eq('id', callerResult.user.id)
    .maybeSingle();
  if (callerProfileError || callerProfile?.role !== 'admin' || callerProfile.is_active !== true) {
    return respond(403, { ok: false, message: 'Active administrator access is required.' });
  }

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
  if (targetUserId === callerResult.user.id) return respond(400, { ok: false, message: 'You cannot remove your own administrator account.' });

  const { data: targetProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('role,is_active')
    .eq('id', targetUserId)
    .maybeSingle();
  if (profileError) return respond(500, { ok: false, message: 'Could not load the target account.' });
  if (!targetProfile) return respond(404, { ok: false, message: 'This account no longer exists.' });
  if (targetProfile.role === 'admin') return respond(403, { ok: false, message: 'Administrator accounts are protected from removal.' });

  const { data: targetAuth, error: targetAuthError } = await adminClient.auth.admin.getUserById(targetUserId);
  if ((targetAuthError || !targetAuth.user) && targetProfile.is_active === false) {
    return respond(200, { ok: true, alreadyRemoved: true, message: 'This account has already been removed.' });
  }
  if (targetAuthError || !targetAuth.user) return respond(404, { ok: false, message: 'The sign-in account could not be found.' });

  const [dasherAppResult, merchantAppResult] = await Promise.all([
    adminClient.from('dasher_applications').select('application_data').eq('user_id', targetUserId).maybeSingle(),
    adminClient.from('merchant_applications').select('application_data').eq('user_id', targetUserId).maybeSingle(),
  ]);
  if (dasherAppResult.error || merchantAppResult.error) {
    return respond(500, { ok: false, message: 'Could not verify identity-document records. No account was removed.' });
  }

  const paths = Array.from(new Set([
    ...identityPaths(dasherAppResult.data?.application_data, targetUserId),
    ...identityPaths(merchantAppResult.data?.application_data, targetUserId),
  ]));
  if (paths.length) {
    const { error: storageError } = await adminClient.storage.from('identity-documents').remove(paths);
    if (storageError) return respond(500, { ok: false, message: 'Could not remove the account identity documents. No account was removed.' });
  }

  // Deactivate first: even if Auth cleanup encounters a platform error, the
  // application and database authorization checks will deny the account.
  const { error: profileUpdateError } = await adminClient
    .from('profiles')
    .update({
      is_active: false,
      full_name: 'Deleted account',
      email: null,
      phone: null,
      avatar_url: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', targetUserId);
  if (profileUpdateError) {
    return respond(500, {
      ok: false,
      message: 'Could not deactivate the account profile: ' + profileUpdateError.message,
      code: profileUpdateError.code || null,
    });
  }

  const cleanup = await Promise.all([
    adminClient.from('account_statuses').upsert({
      user_id: targetUserId,
      status: 'suspended',
      reason: 'Account removed by administrator',
      updated_by: callerResult.user.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' }),
    adminClient.from('customer_addresses').delete().eq('user_id', targetUserId),
    adminClient.from('push_device_tokens').delete().eq('user_id', targetUserId),
    adminClient.from('notifications').delete().eq('user_id', targetUserId),
    adminClient.from('store_members').delete().eq('user_id', targetUserId),
    adminClient.from('dasher_profiles').update({ is_online: false, phone: null }).eq('user_id', targetUserId),
    adminClient.from('merchant_profiles').update({ phone: null, verification_status: 'suspended' }).eq('user_id', targetUserId),
    adminClient.from('stores').update({ is_open: false }).eq('owner_id', targetUserId),
    adminClient.from('dasher_applications').update({ application_status: 'suspended', application_data: {} }).eq('user_id', targetUserId),
    adminClient.from('merchant_applications').update({ application_status: 'suspended', application_data: {} }).eq('user_id', targetUserId),
  ]);
  if (cleanup.some((result) => result.error)) {
    return respond(500, { ok: false, message: 'The account is disabled, but some related personal data could not be cleaned up. Retry removal to finish.' });
  }

  // Supabase soft deletion anonymizes the Auth identity and invalidates its
  // refresh sessions while preserving the user row referenced by order history.
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetUserId, true);
  if (deleteError) {
    return respond(500, { ok: false, message: 'The account is disabled and its profile is anonymized, but Auth cleanup failed: ' + deleteError.message });
  }

  const { error: auditError } = await adminClient.from('admin_audit_logs').insert({
    admin_user_id: callerResult.user.id,
    action: 'user_account_removed',
    target_user_id: null,
    target_resource: 'user',
    details: {
      removed_user_id: targetUserId,
      role: targetProfile.role,
      source: 'admin_center',
      order_history_preserved: true,
      auth_soft_deleted: true,
    },
  });

  return respond(200, {
    ok: true,
    action: 'soft_deleted',
    message: 'Account access removed. Order, delivery and payout history was preserved.',
    auditLogged: !auditError,
  });
});
