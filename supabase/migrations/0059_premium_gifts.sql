create table public.premium_gifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  months integer not null check (months between 1 and 12),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null check (status in ('preparing', 'active', 'finished', 'revoked')),
  stripe_subscription_id text,
  stripe_schedule_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create unique index premium_gifts_one_open_per_user_idx
  on public.premium_gifts (user_id)
  where status in ('preparing', 'active');

alter table public.premium_gifts enable row level security;
revoke all on public.premium_gifts from public, anon, authenticated;
grant all privileges on public.premium_gifts to service_role;

create table public.premium_gift_operation_locks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

alter table public.premium_gift_operation_locks enable row level security;
revoke all on public.premium_gift_operation_locks from public, anon, authenticated;
grant all privileges on public.premium_gift_operation_locks to service_role;
