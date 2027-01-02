# Dhaqso AI integration

Dhaqso AI uses NVIDIA NIM's OpenAI-compatible chat completions endpoint with the Poolside Laguna XS 2.1 model.

## Production secret

In Supabase Dashboard for project `tdhjhovtzkitlmhqwtpz`, open Edge Function Secrets and add:

- Name: `NVIDIA_API_KEY`
- Value: a newly rotated NVIDIA API key

Never place the key in Expo variables, the mobile app bundle, or GitHub. The key previously pasted into chat must be revoked.

## Endpoint

The mobile app calls the authenticated `dhaqso-ai` Supabase Edge Function. The function checks the signed-in user's active profile and role, applies task-level role permissions, rejects common personal-data patterns, and then calls NVIDIA. The provider key is only read from the Edge Function environment.

## Tasks

- Customer: customer support guidance
- Merchant: merchant operations and listing assistance
- Dasher: delivery workflow help
- Admin: application review checklist assistance, aggregate analytics, notification drafting

The AI function does not query orders, identity documents, payment records, exact locations, or customer histories. Do not send confidential or personal data in prompts.

## Client

Use `askDhaqsoAI(task, prompt)` from `src/lib/ai.ts`. A user-facing chat interface and product-specific UI placement still need to be wired into the role dashboards.
