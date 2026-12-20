insert into public.users (id, email)
select id, email
from auth.users
where email is not null
on conflict (id) do nothing;
