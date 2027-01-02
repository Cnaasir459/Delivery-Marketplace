import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

type PartnerRole = 'dasher' | 'merchant';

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

function isApproved(status: unknown): boolean {
  return status === 'approved' || status === 'verified';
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
  if (callerProfileError || !callerProfile || callerProfile.is_active !== true) {
    return respond(403, { ok: false, message: 'An active Dhaqso account is required.' });
  }

  let body: { targetUserId?: string; selfDelete?: boolean };
  try {
    body = await request.json();
  } catch {
    return respond(400, { ok: false, message: 'A valid target account is required.' });
  }
  const targetUserId = body.targetUserId || '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) {
    return respond(400, { ok: false, message: 'The target account ID is invalid.' });
  }
  const selfDelete = body.selfDelete === true && targetUserId === callerResult.user.id;
  if (callerProfile.role !== 'admin' && !selfDelete) {
    return respond(403, { ok: false, message: 'Only an administrator can delete another account.' });
  }
  if (selfDelete && callerProfile.role === 'admin') {
    return respond(403, { ok: false, message: 'Administrator self-deletion is disabled. Ask another administrator to manage this account.' });
  }
  if (targetUserId === callerResult.user.id) {
    return respond(400, { ok: false, message: 'You cannot remove your own administrator account.' });
  }

  const { data: targetProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('role,full_name,email,phone')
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

  if (selfDelete) {
    // Do not remove an account while it is responsible for active marketplace work.
    const activeOrderStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'accepted', 'picked_up'];
    if (targetProfile.role === 'customer') {
      const { count, error } = await adminClient.from('orders').select('id', { count: 'exact', head: true })
        .eq('customer_id', targetUserId).in('status', activeOrderStatuses);
      if (error || (count || 0) > 0) return respond(409, { ok: false, message: 'Complete or cancel your active orders before deleting your account.' });
    }
    if (targetProfile.role === 'merchant') {
      const { data: stores, error: storeError } = await adminClient.from('stores').select('id').eq('owner_id', targetUserId);
      if (storeError) return respond(500, { ok: false, message: 'Could not verify your store orders. No account was deleted.' });
      const storeIds = (stores || []).map((store) => store.id);
      if (storeIds.length) {
        const { count, error } = await adminClient.from('orders').select('id', { count: 'exact', head: true })
          .in('store_id', storeIds).in('status', activeOrderStatuses);
        if (error || (count || 0) > 0) return respond(409, { ok: false, message: 'Resolve all active store orders before deleting your account.' });
      }
    }
    if (targetProfile.role === 'dasher') {
      const { data: dasherProfile, error: dasherError } = await adminClient.from('dasher_profiles').select('id').eq('user_id', targetUserId).maybeSingle();
      if (dasherError) return respond(500, { ok: false, message: 'Could not verify your active deliveries. No account was deleted.' });
      if (dasherProfile?.id) {
        const { count, error } = await adminClient.from('deliveries').select('id', { count: 'exact', head: true })
          .eq('dasher_id', dasherProfile.id).not('status', 'in', '(delivered,cancelled)');
        if (error || (count || 0) > 0) return respond(409, { ok: false, message: 'Finish or hand off your active delivery before deleting your account.' });
      }
    }
  }

  let storagePaths: string[];
  try {
    storagePaths = await collectStoragePaths(adminClient, 'identity-documents', targetUserId);
  } catch (error) {
    return respond(500, {
      ok: false,
      message: error instanceof Error ? error.message : 'Could not inspect account storage.',
    });
  }

  // Read both partner records before deletion. Fail closed if their status cannot be checked.
  const [
    dasherApplicationResult,
    merchantApplicationResult,
    dasherProfileResult,
    merchantProfileResult,
    merchantResult,
  ] = await Promise.all([
    adminClient.from('dasher_applications')
      .select('id,application_status,reviewed_at,reviewed_by')
      .eq('user_id', targetUserId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    adminClient.from('merchant_applications')
      .select('id,application_status,reviewed_at,reviewed_by')
      .eq('user_id', targetUserId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    adminClient.from('dasher_profiles')
      .select('verification_status,phone')
      .eq('user_id', targetUserId).maybeSingle(),
    adminClient.from('merchant_profiles')
      .select('verification_status,phone,email,business_name')
      .eq('user_id', targetUserId).maybeSingle(),
    adminClient.from('merchants')
      .select('business_name')
      .eq('user_id', targetUserId).maybeSingle(),
  ]);

  const recordErrors = [
    dasherApplicationResult.error,
    merchantApplicationResult.error,
    dasherProfileResult.error,
    merchantProfileResult.error,
    merchantResult.error,
  ].filter(Boolean);
  if (recordErrors.length) {
    return respond(500, { ok: false, message: 'Could not verify partner approval and identity records. No account was deleted.' });
  }

  const approvedRoles: PartnerRole[] = [];
  if (
    dasherApplicationResult.data?.application_status === 'approved' ||
    isApproved(dasherProfileResult.data?.verification_status)
  ) approvedRoles.push('dasher');

  if (
    merchantApplicationResult.data?.application_status === 'approved' ||
    isApproved(merchantProfileResult.data?.verification_status)
  ) approvedRoles.push('merchant');

  const retainedPaths = new Set<string>();
  const archiveRows = approvedRoles.map((role) => {
    const rolePrefix = targetUserId + '/' + role + '/';
    const documentPaths = storagePaths.filter((path) => path.startsWith(rolePrefix));
    for (const path of documentPaths) retainedPaths.add(path);

    const application = role === 'dasher'
      ? dasherApplicationResult.data
      : merchantApplicationResult.data;
    const partnerProfile = role === 'dasher'
      ? dasherProfileResult.data
      : merchantProfileResult.data;

    return {
      original_user_id: targetUserId,
      role,
      display_name: targetProfile.full_name || '',
      email: targetProfile.email || targetAuth.user.email || null,
      phone: partnerProfile?.phone || targetProfile.phone || null,
      business_name: role === 'merchant'
        ? (merchantProfileResult.data?.business_name || merchantResult.data?.business_name || null)
        : null,
      application_status: application?.application_status || null,
      verification_status: partnerProfile?.verification_status || 'approved',
      source_application_id: application?.id || null,
      approved_at: application?.reviewed_at || new Date().toISOString(),
      approved_by: application?.reviewed_by || null,
      document_paths: documentPaths,
      archived_reason: 'account_deletion',
    };
  });

  // Archive first. If this fails, do not delete the user or any identity documents.
  for (const archiveRow of archiveRows) {
    const { error: archiveError } = await adminClient
      .from('identity_verifications')
      .upsert(archiveRow, { onConflict: 'original_user_id,role' });
    if (archiveError) {
      return respond(500, {
        ok: false,
        message: 'Could not archive approved identity records. No account was deleted.',
      });
    }
  }

  // Only unapproved or unclassified application documents are removed.
  const pathsToRemove = storagePaths.filter((path) => !retainedPaths.has(path));
  if (pathsToRemove.length) {
    const { error: storageError } = await adminClient.storage
      .from('identity-documents')
      .remove(pathsToRemove);
    if (storageError) {
      return respond(500, {
        ok: false,
        message: 'Could not clean up unapproved identity files. No account was deleted.',
      });
    }
  }

  // Auth deletion cascades ordinary account data. The identity archive and its
  // Storage objects deliberately have no FK/cascade and survive permanently.
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetUserId, false);
  if (deleteError) {
    return respond(500, {
      ok: false,
      message: 'Identity records were preserved, but permanent account deletion failed: ' + deleteError.message,
    });
  }

  const { error: auditError } = selfDelete ? { error: null } : await adminClient.from('admin_audit_logs').insert({
    admin_user_id: callerResult.user.id,
    action: 'user_account_permanently_deleted',
    target_user_id: null,
    target_resource: 'user',
    details: {
      role: targetProfile.role,
      source: 'admin_center',
      deletion_mode: 'hard_delete_with_identity_archive',
      identityRolesArchived: approvedRoles,
      identityDocumentsRetained: retainedPaths.size,
    },
  });

  return respond(200, {
    ok: true,
    action: 'hard_deleted',
    message: selfDelete ? 'Your Dhaqso account was permanently deleted. Approved partner identity records were retained where required for review and compliance.' : 'The account was permanently deleted. Approved partner identity records and documents were retained for administrator review.',
    identityRecordsArchived: archiveRows.length,
    identityDocumentsRetained: retainedPaths.size,
    auditLogged: !auditError,
  });
});
