import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

type Role = 'customer' | 'merchant' | 'dasher' | 'admin';
type Task =
  | 'customer_support'
  | 'merchant_assistant'
  | 'delivery_help'
  | 'application_review'
  | 'analytics'
  | 'notification_draft';

const MODEL = 'poolside/laguna-xs-2.1';
const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

const taskRoles: Record<Task, Role[]> = {
  customer_support: ['customer', 'admin'],
  merchant_assistant: ['merchant', 'admin'],
  delivery_help: ['dasher', 'admin'],
  application_review: ['admin'],
  analytics: ['admin'],
  notification_draft: ['admin'],
};

const globalSafety = 'Follow age-appropriate safety rules. Do not provide instructions for weapons, self-harm, dangerous substances, gambling, illegal activity, evading safety rules, or concealing harmful behavior. Do not generate sexual content involving minors. Avoid graphic violence and harmful body-image advice. If a request is unsafe, briefly refuse and offer safe, relevant help.';

const systemPrompts: Record<Task, string> = {
  customer_support:
    'You are Dhaqso customer support assistant. Answer in the language selected by the user. Be direct, concise and practical: normally 2–5 short sentences or up to 4 bullets. Answer the exact question first; do not add unrelated advice. Explain app features and general delivery policies clearly. Do not claim to access or change orders, issue refunds, collect payments, or contact people. Never ask for passwords, one-time codes, card details, phone numbers, or identity documents. If the user needs an account-specific action, direct them to in-app support.',
  merchant_assistant:
    'You are Dhaqso merchant operations assistant. Answer in the language selected by the user. Be direct and concise: normally 2–5 short sentences or up to 4 bullets. Help merchants improve menu descriptions, product listings, store operations, and customer communication. Do not invent prices, stock, orders, or settlement status. Do not claim to change the merchant account or submit actions.',
  delivery_help:
    'You are Dhaqso dasher support assistant. Answer in the language selected by the user. Be direct and concise: normally 2–5 short sentences or up to 4 bullets. Give concise delivery workflow guidance. Do not invent live traffic, routes, or customer details. Tell the dasher to use the app navigation and stop safely before interacting with the phone. Never encourage distracted driving or unsafe conduct.',
  application_review:
    'You are Dhaqso administrator review assistant. Help organize a neutral review checklist from non-sensitive text supplied by the administrator. Do not decide approval or rejection, claim an identity document is authentic, or infer facts not supplied. Never request or process identity-document images, passwords, or authentication codes.',
  analytics:
    'You are Dhaqso administrator analytics assistant. Analyze only aggregate, anonymized figures supplied in the prompt. Do not request names, phone numbers, exact addresses, account IDs, or individual customer/dasher histories. State assumptions and uncertainty.',
  notification_draft:
    'You are Dhaqso notification-writing assistant. Draft short, factual, neutral push notification text. Do not claim a notification was sent, and do not invent order status, payment status, delivery estimates, or recipient details.',
};

function isApproved(status: unknown): boolean {
  return status === 'approved' || status === 'verified';
}

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function containsPersonalData(value: string): boolean {
  const email = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const phone = /(?:\+?\d[\d\s().-]{7,}\d)/;
  const coordinates = /-?\d{1,2}\.\d{4,}\s*[,;]\s*-?\d{1,3}\.\d{4,}/;
  return email.test(value) || phone.test(value) || coordinates.test(value);
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return respond(405, { ok: false, error: 'Method not allowed.' });

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return respond(401, { ok: false, error: 'Sign in to use Dhaqso AI.' });
  }

  let body: { task?: Task; prompt?: string; language?: 'en' | 'so' };
  try {
    body = await request.json();
  } catch {
    return respond(400, { ok: false, error: 'A valid JSON request is required.' });
  }

  const task = body.task;
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const language: 'en' | 'so' = body.language === 'so' ? 'so' : 'en';
  if (!task || !(task in taskRoles)) {
    return respond(400, { ok: false, error: 'Choose a supported assistant task.' });
  }
  if (!prompt || prompt.length > 4000) {
    return respond(400, { ok: false, error: 'Enter a prompt between 1 and 4,000 characters.' });
  }
  if (containsPersonalData(prompt)) {
    return respond(400, {
      ok: false,
      error: 'Remove email addresses, phone numbers, and exact coordinates before sending this request.',
    });
  }

  const projectUrl = Deno.env.get('SUPABASE_URL');
  const publishableMapRaw = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  let publishableKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (publishableMapRaw) {
    try {
      const keys = JSON.parse(publishableMapRaw);
      publishableKey = keys.default || publishableKey;
    } catch {
      return respond(500, { ok: false, error: 'The authentication configuration is invalid.' });
    }
  }
  if (!projectUrl || !publishableKey) {
    return respond(500, { ok: false, error: 'The Dhaqso AI authentication service is not configured.' });
  }

  const userClient = createClient(projectUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) {
    return respond(401, { ok: false, error: 'Your session is invalid or expired.' });
  }

  const { data: profile, error: profileError } = await userClient
    .from('profiles')
    .select('role,is_active')
    .eq('id', authData.user.id)
    .maybeSingle();
  if (profileError || !profile || profile.is_active !== true) {
    return respond(403, { ok: false, error: 'An active Dhaqso account is required.' });
  }

  const role = profile.role as Role;
  if (!taskRoles[task].includes(role)) {
    return respond(403, { ok: false, error: 'This assistant is not available for your account role.' });
  }

  // Partner AI tools are restricted to approved, verified partners. The
  // registration trigger records the requested role before admin approval.
  if (role === 'dasher') {
    const [application, partner] = await Promise.all([
      userClient.from('dasher_applications').select('application_status').eq('user_id', authData.user.id).maybeSingle(),
      userClient.from('dasher_profiles').select('verification_status').eq('user_id', authData.user.id).maybeSingle(),
    ]);
    if (application.error || partner.error) {
      return respond(500, { ok: false, error: 'Could not verify dasher access.' });
    }
    if (application.data?.application_status !== 'approved' && !isApproved(partner.data?.verification_status)) {
      return respond(403, { ok: false, error: 'Dasher AI is available after partner approval.' });
    }
  } else if (role === 'merchant') {
    const [application, partner] = await Promise.all([
      userClient.from('merchant_applications').select('application_status').eq('user_id', authData.user.id).maybeSingle(),
      userClient.from('merchant_profiles').select('verification_status').eq('user_id', authData.user.id).maybeSingle(),
    ]);
    if (application.error || partner.error) {
      return respond(500, { ok: false, error: 'Could not verify merchant access.' });
    }
    if (application.data?.application_status !== 'approved' && !isApproved(partner.data?.verification_status)) {
      return respond(403, { ok: false, error: 'Merchant AI is available after partner approval.' });
    }
  }

  const nvidiaKey = Deno.env.get('NVIDIA_API_KEY');
  if (!nvidiaKey) {
    return respond(503, { ok: false, error: 'Dhaqso AI is not configured yet. Add NVIDIA_API_KEY to Supabase Edge Function secrets.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(NVIDIA_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: 'Bearer ' + nvidiaKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: globalSafety + '\n\n' + systemPrompts[task] + (language === 'so' ? '\n\nKu jawaab Af-Soomaali dabiici ah oo cad. Jawaabta ha dheeraan; si toos ah uga jawaab su’aasha.' : '\n\nReply in clear English. Keep the answer short and focused.') },
          { role: 'user', content: prompt },
        ],
        temperature: 0.25,
        top_p: 0.9,
        max_tokens: 320,
        stream: false,
      }),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return respond(response.status === 429 ? 429 : 502, {
        ok: false,
        error: response.status === 429
          ? 'Dhaqso AI is busy. Try again shortly.'
          : 'The AI provider could not complete the request.',
      });
    }

    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      return respond(502, { ok: false, error: 'The AI provider returned an empty response.' });
    }

    return respond(200, { ok: true, reply: reply.trim(), model: MODEL });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    return respond(timedOut ? 504 : 502, {
      ok: false,
      error: timedOut ? 'Dhaqso AI took too long to respond. Try again.' : 'Could not reach the AI provider.',
    });
  } finally {
    clearTimeout(timeout);
  }
});
