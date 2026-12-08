begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000301', 'goal-history@example.invalid');
insert into public.profiles (user_id, name, sex, age, height_cm, current_weight_kg, primary_goal, experience, daily_activity, sleep_hours, sleep_quality, stress_level)
values ('00000000-0000-4000-8000-000000000301', 'Prueba', 'male', 30, 175, 75, 'Mantener peso', 'Nunca he entrenado', 'Ligera', 8, 'Buena', 'Bajo');

select is((select count(*) from public.profile_goal_history where user_id = '00000000-0000-4000-8000-000000000301'), 1::bigint, 'Crear perfil guarda el objetivo inicial');
update public.profiles set name = 'Otro nombre' where user_id = '00000000-0000-4000-8000-000000000301';
select is((select count(*) from public.profile_goal_history where user_id = '00000000-0000-4000-8000-000000000301'), 1::bigint, 'Cambios ajenos al objetivo no crean registros');
update public.profiles set primary_goal = 'Ganar fuerza' where user_id = '00000000-0000-4000-8000-000000000301';
select is((select count(*) from public.profile_goal_history where user_id = '00000000-0000-4000-8000-000000000301' and primary_goal = 'Ganar fuerza'), 1::bigint, 'Se registra el cambio de objetivo');
update public.profiles set target_weight_kg = 72 where user_id = '00000000-0000-4000-8000-000000000301';
select is((select count(*) from public.profile_goal_history where user_id = '00000000-0000-4000-8000-000000000301' and target_weight_kg = 72), 1::bigint, 'Se registra el cambio de peso objetivo');
update public.profiles set target_weight_kg = 72 where user_id = '00000000-0000-4000-8000-000000000301';
select is((select count(*) from public.profile_goal_history where user_id = '00000000-0000-4000-8000-000000000301'), 3::bigint, 'Repetir el mismo valor no crea un registro');
select is(has_table_privilege('authenticated', 'public.profile_goal_history', 'select'), false, 'Los clientes no pueden consultar historiales directamente');
select is(has_table_privilege('authenticated', 'public.profile_goal_history', 'insert'), false, 'Los clientes no pueden modificar historiales directamente');
delete from public.profiles where user_id = '00000000-0000-4000-8000-000000000301';
delete from public.users where id = '00000000-0000-4000-8000-000000000301';
select is((select count(*) from public.profile_goal_history where user_id = '00000000-0000-4000-8000-000000000301'), 0::bigint, 'Eliminar la cuenta elimina su historial');
select * from finish();
rollback;
