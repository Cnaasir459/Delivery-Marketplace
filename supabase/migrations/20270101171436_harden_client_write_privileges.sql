-- Remove client-side capabilities that bypass row-level security.
revoke truncate on all tables in schema public from anon, authenticated;

-- Profiles are created by the auth trigger and role changes are performed by
-- the administrator-only review_application function. Clients may only edit
-- ordinary profile fields.
revoke insert, update, delete on table public.profiles from anon, authenticated;
grant update (full_name, phone, avatar_url) on table public.profiles to authenticated;

-- Store status, owner, identity and category are controlled by the admin flow.
-- Merchants may update operational/business fields and their pickup coordinates.
revoke update on table public.stores from anon, authenticated;
grant update (
  name, description, phone, email, address, city, region,
  latitude, longitude, is_open, delivery_fee, minimum_order
) on table public.stores to authenticated;

-- These records are written by trusted SECURITY DEFINER workflows/triggers,
-- never directly by mobile clients.
revoke insert, update, delete on table public.merchant_profiles, public.dasher_profiles
  from anon, authenticated;
revoke insert, update, delete on table public.orders, public.order_items, public.deliveries
  from anon, authenticated;
revoke insert, update, delete on table public.payments, public.payouts,
  public.payout_ledger, public.payment_audit_log, public.escrow_transactions
  from anon, authenticated;
revoke insert, update, delete on table public.delivery_pins, public.delivery_proofs,
  public.order_status_history, public.order_milestones, public.admin_audit_logs
  from anon, authenticated;

-- Pin search_path for application-owned SECURITY DEFINER functions.
alter function public.is_admin() set search_path = '';
alter function public.owns_store(uuid) set search_path = '';
alter function public.protect_profile_sensitive_fields() set search_path = '';
alter function public.submit_role_application(text, jsonb) set search_path = '';
alter function public.transition_delivery_status(uuid, public.delivery_status, text) set search_path = '';
alter function public.transition_order_status(uuid, public.order_status) set search_path = '';
