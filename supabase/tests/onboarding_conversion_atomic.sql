begin;

select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000301', 'onboarding-atomic-test@example.invalid'),
  ('00000000-0000-4000-8000-000000000302', 'onboarding-rollback-test@example.invalid');
insert into public.onboarding_sessions (id, session_token_hash, status, expires_at) values
  ('00000000-0000-4000-8000-000000000303', repeat('a', 64), 'completed', now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000000304', repeat('b', 64), 'completed', now() + interval '1 day'),
  ('00000000-0000-4000-8000-000000000305', repeat('c', 64), 'completed', now() - interval '1 day');

create function pg_temp.onboarding_profile(p_user_id uuid, p_age integer default 30)
returns jsonb language sql as $$
  select jsonb_build_object(
    'user_id', p_user_id, 'name', 'Test', 'motivation', null,
    'sex', 'female', 'age', p_age, 'height_cm', 170, 'current_weight_kg', 70,
    'target_weight_kg', null, 'primary_goal', 'Salud', 'diet_preference', 'Omnívoro',
    'experience', 'Principiante', 'training_continuity', null, 'training_technique', null,
    'daily_activity', 'Moderada', 'sleep_hours', 7.5, 'sleep_quality', 'not_provided',
    'stress_level', 'not_provided', 'days_per_week', 3, 'session_duration_minutes', 60,
    'meal_count', 4, 'training_place', 'Casa', 'training_equipment', '[]'::jsonb,
    'workout_planning_mode', 'auto', 'workout_distribution', 'full_body',
    'workout_distribution_four', 'automatic', 'workout_distribution_five', 'automatic',
    'workout_distribution_six', 'automatic', 'restrictions', '[]'::jsonb,
    'food_restrictions', '[]'::jsonb, 'priorities', '[]'::jsonb,
    'disliked_foods', '[]'::jsonb, 'preferred_meal_styles', '[]'::jsonb,
    'meals_out_slots', '[]'::jsonb
  );
$$;

select is(
  has_function_privilege('authenticated', 'public.convert_onboarding_session(uuid,uuid,jsonb,text,text)', 'execute'),
  false,
  'Los clientes no pueden ejecutar la conversión'
);
select is(
  has_function_privilege('service_role', 'public.convert_onboarding_session(uuid,uuid,jsonb,text,text)', 'execute'),
  true,
  'El servidor puede ejecutar la conversión'
);
select is(
  public.convert_onboarding_session(
    '00000000-0000-4000-8000-000000000303',
    '00000000-0000-4000-8000-000000000301',
    pg_temp.onboarding_profile('00000000-0000-4000-8000-000000000301'),
    '1.0',
    'es'
  ),
  'converted:auto',
  'Una sesión válida se convierte'
);
select is(
  (select status::text from public.onboarding_sessions where id = '00000000-0000-4000-8000-000000000303'),
  'converted',
  'La sesión queda completada junto con el perfil'
);
select is(
  (select auth_user_id from public.onboarding_sessions where id = '00000000-0000-4000-8000-000000000303'),
  '00000000-0000-4000-8000-000000000301'::uuid,
  'La sesión queda vinculada a la cuenta'
);
select is(
  (select count(*) from public.profiles where user_id = '00000000-0000-4000-8000-000000000301'),
  1::bigint,
  'Se crea un único perfil'
);
select is(
  (select count(*) from public.user_consents where user_id = '00000000-0000-4000-8000-000000000301' and accepted),
  2::bigint,
  'Se registran los consentimientos requeridos'
);
select is(
  (select count(*) from public.body_measurements where user_id = '00000000-0000-4000-8000-000000000301'),
  1::bigint,
  'Se crea una única medida inicial'
);
select is(
  public.convert_onboarding_session(
    '00000000-0000-4000-8000-000000000303',
    '00000000-0000-4000-8000-000000000301',
    pg_temp.onboarding_profile('00000000-0000-4000-8000-000000000301'),
    '1.0',
    'es'
  ),
  'converted:auto',
  'Reintentar una conversión ya hecha es seguro'
);
select is(
  (select count(*) from public.user_consents where user_id = '00000000-0000-4000-8000-000000000301'),
  2::bigint,
  'El reintento no duplica consentimientos'
);
select is(
  (select count(*) from public.body_measurements where user_id = '00000000-0000-4000-8000-000000000301'),
  1::bigint,
  'El reintento no duplica medidas'
);
select throws_ok($test$
  select public.convert_onboarding_session(
    '00000000-0000-4000-8000-000000000304',
    '00000000-0000-4000-8000-000000000302',
    pg_temp.onboarding_profile('00000000-0000-4000-8000-000000000302', 17),
    '1.0',
    'es'
  )
$test$, '23514', null, 'Un perfil inválido revierte toda la conversión');
select is(
  (select status::text from public.onboarding_sessions where id = '00000000-0000-4000-8000-000000000304'),
  'completed',
  'El fallo no deja la sesión reclamada'
);
select is(
  (select converted_user_id from public.onboarding_sessions where id = '00000000-0000-4000-8000-000000000304'),
  null::uuid,
  'El fallo no deja una conversión a medias'
);
select is(
  (select count(*) from public.profiles where user_id = '00000000-0000-4000-8000-000000000302'),
  0::bigint,
  'El fallo no deja un perfil parcial'
);
select is(
  (select count(*) from public.user_consents where user_id = '00000000-0000-4000-8000-000000000302'),
  0::bigint,
  'El fallo revierte también los consentimientos'
);
select is(
  public.convert_onboarding_session(
    '00000000-0000-4000-8000-000000000305',
    '00000000-0000-4000-8000-000000000301',
    pg_temp.onboarding_profile('00000000-0000-4000-8000-000000000301'),
    '1.0',
    'es'
  ),
  'expired',
  'Una sesión caducada sin reclamar se rechaza'
);
select is(
  (select converted_user_id from public.onboarding_sessions where id = '00000000-0000-4000-8000-000000000305'),
  null::uuid,
  'Una sesión caducada no queda reclamada'
);

select * from finish();
rollback;
