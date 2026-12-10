begin;

select plan(24);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000201', 'checkin-test@example.invalid'),
  ('00000000-0000-4000-8000-000000000202', 'checkin-other@example.invalid');
insert into public.profiles
  (user_id, name, sex, age, height_cm, current_weight_kg, primary_goal, experience,
   daily_activity, sleep_hours, sleep_quality, stress_level, days_per_week, session_duration_minutes,
   training_place, training_equipment, workout_plan_review_needed, nutrition_plan_review_needed)
values
  ('00000000-0000-4000-8000-000000000201', 'Test', 'male', 30, 180, 80, 'Objetivo inicial',
   'Nunca he entrenado', 'Activo', 8, 'Bien', 'Bajo', 3, 60, 'Casa', '[]', true, true);
insert into public.exercises (id, name, description, category, difficulty)
values ('00000000-0000-4000-8000-000000000203', 'Checkin test exercise', 'Test', 'test', 'beginner');
insert into public.foods_catalog (id, name, category, calories_per_100g, protein_per_100g, carbs_per_100g, fats_per_100g)
values ('00000000-0000-4000-8000-000000000204', 'Checkin test food', 'test', 100, 10, 10, 1);
insert into public.plan_generation_runs (id, user_id, run_type, engine_version)
values ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000201', 'initial_generation', 'test');
insert into public.workout_plans (id, user_id, name) values
  ('00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000201', 'Test'),
  ('00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-000000000202', 'Other');
insert into public.nutrition_plans (id, user_id, name)
values ('00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000201', 'Test');
insert into public.workout_plan_versions (id, workout_plan_id, generation_run_id, version_number, reason)
values ('00000000-0000-4000-8000-000000000209', '00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000205', 1, 'onboarding');
insert into public.nutrition_plan_versions
  (id, nutrition_plan_id, generation_run_id, version_number, reason, calories, protein_grams, carbs_grams, fats_grams, meal_count)
values ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000205', 1, 'onboarding', 2000, 100, 200, 50, 3);

create temporary table checkin_initial_profile as
  select to_jsonb(p) as value from public.profiles p where p.user_id = '00000000-0000-4000-8000-000000000201';

create function pg_temp.workout(p_version uuid, p_exercise uuid default '00000000-0000-4000-8000-000000000203')
returns jsonb language sql as $$
  select jsonb_build_object('plan_id', '00000000-0000-4000-8000-000000000206', 'version_id', p_version,
    'adaptations', '[]'::jsonb, 'days', jsonb_build_array(jsonb_build_object('name', 'Dia',
      'exercises', jsonb_build_array(jsonb_build_object('exercise_id', p_exercise, 'sets', 2, 'repetitions', '8-12', 'restSeconds', 60)))));
$$;
create function pg_temp.nutrition(p_version uuid, p_food text default 'Checkin test food')
returns jsonb language sql as $$
  select jsonb_build_object('plan_id', '00000000-0000-4000-8000-000000000208', 'version_id', p_version,
    'calories', 2000, 'proteinGrams', 100, 'carbsGrams', 200, 'fatsGrams', 50, 'mealCount', 3,
    'meals', jsonb_build_array(jsonb_build_object('name', 'Comida', 'suggestedTime', '12:00', 'targetCalories', 500,
      'items', jsonb_build_array(jsonb_build_object('name', p_food, 'quantityGrams', 100, 'role', 'protein', 'weightBasis', 'as_served')))));
$$;
create function pg_temp.checkin(p_workout jsonb, p_nutrition jsonb, p_expected jsonb default null)
returns text language sql as $$
  select public.publish_checkin('00000000-0000-4000-8000-000000000201',
    coalesce(p_expected, to_jsonb(p)), to_jsonb(p) || '{"primary_goal":"Objetivo nuevo","workout_plan_review_needed":false,"nutrition_plan_review_needed":false}'::jsonb,
    '{"progress_snapshot":null}', 'goal_change', p_workout, p_nutrition)
  from public.profiles p where p.user_id = '00000000-0000-4000-8000-000000000201';
$$;

select is(has_function_privilege('authenticated', 'public.publish_checkin(uuid,jsonb,jsonb,jsonb,text,jsonb,jsonb)', 'execute'), false, 'El cliente no puede publicar');
select is(has_function_privilege('service_role', 'public.publish_checkin(uuid,jsonb,jsonb,jsonb,text,jsonb,jsonb)', 'execute'), true, 'El servidor puede publicar');
select throws_ok($test$
  select pg_temp.checkin(pg_temp.workout('00000000-0000-4000-8000-000000000209'),
    pg_temp.nutrition('00000000-0000-4000-8000-000000000210', 'Missing food'))
$test$, '23502', null, 'Un fallo en nutrición revierte también entrenamiento y perfil');
select is((select primary_goal from public.profiles where user_id = '00000000-0000-4000-8000-000000000201'), 'Objetivo inicial', 'El perfil anterior sigue intacto');
select is((select count(*) from public.plan_generation_runs where user_id = '00000000-0000-4000-8000-000000000201'), 1::bigint, 'No queda una ejecución parcial');
select is((select count(*) from public.workout_plan_versions where workout_plan_id = '00000000-0000-4000-8000-000000000206'), 1::bigint, 'No queda una rutina parcial');
select is((select count(*) from public.nutrition_plan_versions where nutrition_plan_id = '00000000-0000-4000-8000-000000000208'), 1::bigint, 'No queda una dieta parcial');
select throws_ok($test$
  select pg_temp.checkin(pg_temp.workout('00000000-0000-4000-8000-000000000209', '00000000-0000-4000-8000-000000000299'),
    pg_temp.nutrition('00000000-0000-4000-8000-000000000210'))
$test$, '23503', null, 'Un fallo en entrenamiento tampoco deja cambios');
select is(pg_temp.checkin(
  pg_temp.workout('00000000-0000-4000-8000-000000000209') || '{"plan_id":"00000000-0000-4000-8000-000000000207"}'::jsonb, null),
  'changed', 'No se publica una rutina de otro usuario');
select is(pg_temp.checkin(pg_temp.workout('00000000-0000-4000-8000-000000000209'),
  pg_temp.nutrition('00000000-0000-4000-8000-000000000210')), 'published', 'La revisión general se publica');
select is((select count(*) from public.workout_plan_versions where workout_plan_id = '00000000-0000-4000-8000-000000000206' and active), 1::bigint, 'Una única rutina activa');
select is((select count(*) from public.nutrition_plan_versions where nutrition_plan_id = '00000000-0000-4000-8000-000000000208' and active), 1::bigint, 'Una única dieta activa');
select is((select count(*) from public.workout_exercises e join public.workout_days d on d.id = e.workout_day_id join public.workout_plan_versions v on v.id = d.workout_plan_version_id where v.active and v.workout_plan_id = '00000000-0000-4000-8000-000000000206'), 1::bigint, 'Se publica el ejercicio');
select is((select count(*) from public.nutrition_meal_items i join public.nutrition_meals m on m.id = i.meal_id join public.nutrition_plan_versions v on v.id = m.nutrition_plan_version_id where v.active and v.nutrition_plan_id = '00000000-0000-4000-8000-000000000208'), 1::bigint, 'Se publica el alimento');
select is(pg_temp.checkin(pg_temp.workout('00000000-0000-4000-8000-000000000209'), null), 'changed', 'Una versión obsoleta no se publica');
select is(pg_temp.checkin(null, pg_temp.nutrition('00000000-0000-4000-8000-000000000210'), (select value from checkin_initial_profile)), 'changed', 'Un perfil obsoleto no se publica');
select is(pg_temp.checkin(pg_temp.workout((select id from public.workout_plan_versions where workout_plan_id = '00000000-0000-4000-8000-000000000206' and active)), null), 'published', 'Se puede publicar solo entrenamiento');
select is(pg_temp.checkin(null, pg_temp.nutrition((select id from public.nutrition_plan_versions where nutrition_plan_id = '00000000-0000-4000-8000-000000000208' and active))), 'published', 'Se puede publicar solo nutrición');
select is(pg_temp.checkin(null, null), 'profile_updated', 'Se puede guardar solo el perfil');
select is(pg_temp.checkin(null, null, (select value from checkin_initial_profile)), 'changed', 'Un perfil antiguo tampoco puede sobrescribir cambios al conservar el plan');
select is(pg_temp.checkin(pg_temp.workout(null), null), 'changed', 'No se crea una versión si apareció otra activa');
update public.workout_plan_versions set active = false where workout_plan_id = '00000000-0000-4000-8000-000000000206' and active;
select is(pg_temp.checkin(pg_temp.workout(null), null), 'published', 'Se recupera una rutina sin versión activa');
insert into public.body_measurements (user_id, measured_at, weight_kg)
values ('00000000-0000-4000-8000-000000000201', '2026-01-01', 80);
select is(pg_temp.checkin(pg_temp.workout((select id from public.workout_plan_versions where workout_plan_id = '00000000-0000-4000-8000-000000000206' and active)), null), 'changed', 'Una medida nueva exige volver a revisar');
select is((select public.publish_checkin(
  p.user_id, to_jsonb(p), to_jsonb(p), '{}', 'injury_change',
  pg_temp.workout((select id from public.workout_plan_versions where workout_plan_id = '00000000-0000-4000-8000-000000000206' and active)), null)
  from public.profiles p where p.user_id = '00000000-0000-4000-8000-000000000201'),
  'published', 'La revisión que no utiliza medidas no se bloquea por tenerlas');

select * from finish();
rollback;
