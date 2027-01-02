-- Keep the live-store order RPC closed until real payment verification exists.
-- Demo Kitchen gets a clearly labelled, no-payment test-order path that creates a
-- real backend delivery row so the dasher workflow can be tested end to end.

alter table public.orders
  add column if not exists is_test_order boolean not null default false;

revoke execute on function public.create_customer_order(
  uuid, jsonb, text, text, text, text, double precision, double precision, text
) from public, anon, authenticated;

create or replace function public.create_demo_order(
  p_items jsonb,
  p_delivery_address text,
  p_delivery_city text,
  p_delivery_town text default null,
  p_delivery_region text default null,
  p_delivery_latitude double precision default null,
  p_delivery_longitude double precision default null,
  p_customer_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_order_id uuid;
  v_note text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_delivery_latitude is null or p_delivery_longitude is null then
    raise exception 'Detect your delivery location or place the map pin before submitting the demo order';
  end if;

  if lower(trim(coalesce(p_delivery_city, ''))) not in (
    'mogadishu', 'afgooye', 'afgoye', 'wanlaweyn', 'walaweyn'
  ) then
    raise exception 'Demo deliveries are currently limited to Mogadishu, Afgoye, and Wanlaweyn';
  end if;

  -- This RPC is permanently restricted to the dedicated Demo Kitchen store.
  v_result := public.create_customer_order(
    '00000000-0000-4000-8000-000000000501'::uuid,
    p_items,
    p_delivery_address,
    p_delivery_city,
    p_delivery_town,
    p_delivery_region,
    p_delivery_latitude,
    p_delivery_longitude,
    p_customer_note
  );

  v_order_id := (v_result->>'order_id')::uuid;
  v_note := '[DEMO TEST ORDER - NO PAYMENT PROCESSED]';
  if nullif(trim(coalesce(p_customer_note, '')), '') is not null then
    v_note := v_note || ' ' || trim(p_customer_note);
  end if;

  update public.orders
  set is_test_order = true,
      customer_note = v_note,
      updated_at = now()
  where id = v_order_id
    and customer_id = auth.uid()
    and store_id = '00000000-0000-4000-8000-000000000501'::uuid;

  if not found then
    raise exception 'Could not mark the demo order correctly';
  end if;

  return v_result || jsonb_build_object(
    'is_test_order', true,
    'payment_processed', false
  );
end;
$$;

revoke all on function public.create_demo_order(
  jsonb, text, text, text, text, double precision, double precision, text
) from public, anon;
grant execute on function public.create_demo_order(
  jsonb, text, text, text, text, double precision, double precision, text
) to authenticated;
