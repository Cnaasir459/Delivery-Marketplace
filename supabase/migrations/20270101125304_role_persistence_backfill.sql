update public.profiles p
set role = 'merchant'
from public.merchant_applications ma
where ma.user_id = p.id
  and ma.application_status = 'approved'
  and p.role = 'customer';

update public.profiles p
set role = 'dasher'
from public.dasher_applications da
where da.user_id = p.id
  and da.application_status = 'approved'
  and p.role = 'customer';
