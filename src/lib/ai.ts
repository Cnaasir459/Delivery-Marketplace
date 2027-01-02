import { supabase } from './supabase';

export type DhaqsoAiTask =
  | 'customer_support'
  | 'merchant_assistant'
  | 'delivery_help'
  | 'application_review'
  | 'analytics'
  | 'notification_draft';

export type DhaqsoAiResponse = {
  ok: true;
  reply: string;
  model: string;
};

export async function askDhaqsoAI(
  task: DhaqsoAiTask,
  prompt: string,
  language: 'en' | 'so' = 'en',
): Promise<DhaqsoAiResponse> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) throw new Error('Enter a question first.');
  if (cleanPrompt.length > 4000) throw new Error('Keep the question under 4,000 characters.');

  const { data, error } = await supabase.functions.invoke('dhaqso-ai', {
    body: { task, prompt: cleanPrompt, language },
  });

  if (error) {
    let message = error.message || 'Dhaqso AI request failed.';
    const context = (error as { context?: unknown }).context;
    if (context && typeof context === 'object' && 'json' in context && typeof (context as { json?: unknown }).json === 'function') {
      try {
        const payload = await (context as Response).json();
        if (typeof payload?.error === 'string') message = payload.error;
      } catch { /* Keep the original Supabase error message. */ }
    }
    throw new Error(message);
  }
  if (!data?.ok || typeof data.reply !== 'string') {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Dhaqso AI returned an invalid response.');
  }

  return data as DhaqsoAiResponse;
}
