create table public.profile_goal_history (
  id uuid primary key default gen_random_uuid(),
  sequence bigint generated always as identity unique,
  user_id uuid not null references public.users(id) on delete cascade,
  primary_goal text not null,
  target_weight_kg numeric(6, 2),
  recorded_at timestamptz not null default now(),
  is_baseline boolean not null default false
);

create index profile_goal_history_user_sequence_idx on public.profile_goal_history(user_id, sequence desc);
alter table public.profile_goal_history enable row level security;
revoke all on public.profile_goal_history from public, anon, authenticated;
grant all privileges on public.profile_goal_history to service_role;

create function public.record_profile_goal_history()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.primary_goal is distinct from old.primary_goal
    or new.target_weight_kg is distinct from old.target_weight_kg then
    insert into public.profile_goal_history(user_id, primary_goal, target_weight_kg)
      values (new.user_id, new.primary_goal, new.target_weight_kg);
  end if;
  return new;
end;
$$;

revoke all on function public.record_profile_goal_history() from public, anon, authenticated;

create trigger record_profile_goal_history
after insert or update of primary_goal, target_weight_kg on public.profiles
for each row execute function public.record_profile_goal_history();

insert into public.profile_goal_history(user_id, primary_goal, target_weight_kg, is_baseline)
select user_id, primary_goal, target_weight_kg, true from public.profiles;
