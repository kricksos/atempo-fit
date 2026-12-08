begin;
select plan(4);
select is(has_table_privilege('authenticated', 'public.progress_checkins', 'select'), false, 'Los clientes no consultan revisiones directamente');
select is(has_table_privilege('authenticated', 'public.progress_checkins', 'insert'), false, 'Los clientes no crean revisiones directamente');
select is(has_table_privilege('authenticated', 'public.progress_checkins', 'update'), false, 'Los clientes no modifican revisiones directamente');
select is(
  has_table_privilege('service_role', 'public.progress_checkins', 'select')
  and has_table_privilege('service_role', 'public.progress_checkins', 'insert')
  and has_table_privilege('service_role', 'public.progress_checkins', 'update'),
  true, 'El servidor conserva acceso a las revisiones'
);
select * from finish();
rollback;
