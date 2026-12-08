create or replace function public.account_access_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users
    where id = (select auth.uid())
      and deleted_at is null
      and (banned_until is null or banned_until <= now())
  );
$$;

revoke all on function public.account_access_allowed() from public, anon;
grant execute on function public.account_access_allowed() to authenticated, service_role;

do $$
declare
  table_name text;
begin
  for table_name in
    select c.relname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relrowsecurity
  loop
    execute format(
      'create policy account_not_blocked on public.%I as restrictive for all to authenticated using ((select public.account_access_allowed())) with check ((select public.account_access_allowed()))',
      table_name
    );
  end loop;
end;
$$;

create or replace function public.account_controls_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relrowsecurity
      and not exists (
        select 1 from pg_catalog.pg_policy p
        where p.polrelid = c.oid
          and p.polname = 'account_not_blocked'
          and not p.polpermissive
          and p.polcmd = '*'
          and (select oid from pg_catalog.pg_roles where rolname = 'authenticated') = any (p.polroles)
          and pg_catalog.pg_get_expr(p.polqual, p.polrelid) like '%account_access_allowed()%'
          and pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) like '%account_access_allowed()%'
      )
  );
$$;

revoke all on function public.account_controls_ready() from public, anon, authenticated;
grant execute on function public.account_controls_ready() to service_role;
