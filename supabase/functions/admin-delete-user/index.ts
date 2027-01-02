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

async function collectStoragePaths(
  adminClient: ReturnType<typeof createClient>,
  bucket: string,
  prefix: string,
): Promise<string[]> {
  const { data, error } = await adminClient.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error) throw new Error('Could not list account storage objects: ' + error.message);

  const paths: string[] = [];
  for (const entry of data || []) {
    const path = prefix + '/' + entry.name;
    if (entry.id) {
      paths.push(path);
    } else {
      paths.push(...await collectStoragePaths(adminClient, bucket, path));
    }
  }
  return paths;
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return respond(405, { ok: false, message: 'Method not allowed.' });

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return respond(401, { ok: false, message: 'Sign in as an administrator first.' });
  }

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
  if (!projectUrl || !anonKey || !secretKey) {
    return respond(500, { ok: false, message: 'The account management service is not configured.' });
  }

  const userClient = createClient(projectUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: callerResult, error: callerError } = await userClient.auth.getUser();
  if (callerError || !callerResult.user) {
    return respond(401, { ok: false, message: 'Your administrator session is invalid or expired.' });
  }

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
  if (targetUserId === callerResult.user.id) {
    return respond(400, { ok: false, message: 'You cannot remove your own administrator account.' });
  }

  const { data: targetProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', targetUserId)
    .maybeSingle();
  if (profileError) return respond(500, { ok: false, message: 'Could not load the target account.' });
  if (!targetProfile) return respond(404, { ok: false, message: 'This account no longer exists.' });
  if (targetProfile.role === 'admin') {
    return respond(403, { ok: false, message: 'Administrator accounts are protected from removal.' });
  }

  const { data: targetAuth, error: targetAuthError } = await adminClient.auth.admin.getUserById(targetUserId);
  if (targetAuthError || !targetAuth.user) {
    return respond(404, { ok: false, message: 'The sign-in account could not be found.' });
  }

  // Remove every object in this user's identity-document storage folder first.
  let storagePaths: string[];
  try {
    storagePaths = await collectStoragePaths(adminClient, 'identity-documents', targetUserId);
  } catch (error) {
    return respond(500, {
      ok: false,
      message: error instanceof Error ? error.message : 'Could not inspect account storage.',
    });
  }
  if (storagePaths.length) {
    const { error: storageError } = await adminClient.storage
      .from('identity-documents')
      .remove(storagePaths);
    if (storageError) {
      return respond(500, {
        ok: false,
        message: 'Could not remove the account files. No account was deleted.',
      });
    }
  }

  // Hard-delete Auth user. Database ON DELETE CASCADE constraints remove
  // profiles, addresses, partner records, stores, orders, deliveries,
  // payments, and other user-owned rows in the same database transaction.
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetUserId, false);
  if (deleteError) {
    return respond(500, {
      ok: false,
      message: 'Account files were removed, but permanent account deletion failed: ' + deleteError.message,
    });
  }

  // Keep a minimal administrative event without retaining the deleted user's ID.
  const { error: auditError } = await adminClient.from('admin_audit_logs').insert({
    admin_user_id: callerResult.user.id,
    action: 'user_account_permanently_deleted',
    target_user_id: null,
    target_resource: 'user',
    details: {
      role: targetProfile.role,
      source: 'admin_center',
      deletion_mode: 'hard_delete_with_cascade',
    },
  });

  return respond(200, {
    ok: true,
    action: 'hard_deleted',
    message: 'The account and its associated database records were permanently deleted.',
    storageObjectsRemoved: storagePaths.length,
    auditLogged: !auditError,
  });
});
