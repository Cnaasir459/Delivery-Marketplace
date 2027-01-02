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
): Promise<DhaqsoAiResponse> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) throw new Error('Enter a question first.');
  if (cleanPrompt.length > 4000) throw new Error('Keep the question under 4,000 characters.');

  const { data, error } = await supabase.functions.invoke('dhaqso-ai', {
    body: { task, prompt: cleanPrompt },
  });

  if (error) throw new Error(error.message || 'Dhaqso AI request failed.');
  if (!data?.ok || typeof data.reply !== 'string') {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Dhaqso AI returned an invalid response.');
  }

  return data as DhaqsoAiResponse;
}
