alter type public.delivery_status add value if not exists 'traveling_to_pickup';
alter type public.delivery_status add value if not exists 'arrived_at_pickup';
alter type public.delivery_status add value if not exists 'traveling_to_customer';
