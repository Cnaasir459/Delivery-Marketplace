export type AuthApiResponse = {
  ok?: boolean;
  error?: string;
  verified?: boolean;
};

const authApiUrl = process.env.EXPO_PUBLIC_AUTH_API_URL?.replace(/\/$/, '');

async function post(path: string, body: Record<string, string>): Promise<AuthApiResponse> {
  if (!authApiUrl) throw new Error('SMS verification is not configured.');
  const response = await fetch(authApiUrl + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({})) as AuthApiResponse;
  if (!response.ok || data.ok === false) throw new Error(data.error || 'SMS verification failed.');
  return data;
}

export function sendSmsCode(phone: string, name: string, email: string): Promise<AuthApiResponse> {
  return post('/auth/sms/send', { phone, name, email });
}

export function verifySmsCode(phone: string, code: string): Promise<AuthApiResponse> {
  return post('/auth/sms/verify', { phone, code });
}
