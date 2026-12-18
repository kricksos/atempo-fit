create or replace function public.convert_onboarding_session(
  p_session_id uuid,
  p_user_id uuid,
  p_profile jsonb,
  p_consent_version text,
  p_consent_language text
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.onboarding_sessions%rowtype;
  v_profile public.profiles%rowtype;
  v_existing_profile public.profiles%rowtype;
  v_consent_type public.consent_type;
  v_accepted boolean;
  v_planning_mode text;
begin
  if p_profile is null
    or jsonb_typeof(p_profile) is distinct from 'object'
    or p_profile->>'user_id' is distinct from p_user_id::text then
    return 'invalid_profile';
  end if;

  perform 1 from public.users where id = p_user_id for update;
  if not found then return 'user_missing'; end if;

  select * into v_session
  from public.onboarding_sessions
  where id = p_session_id
  for update;
  if not found
    or v_session.status not in ('completed', 'converted')
    or (v_session.auth_user_id is not null and v_session.auth_user_id <> p_user_id)
    or (v_session.converted_user_id is not null and v_session.converted_user_id <> p_user_id) then
    return 'invalid_session';
  end if;
  if v_session.expires_at <= now() and v_session.converted_user_id is distinct from p_user_id then
    return 'expired';
  end if;

  v_profile := jsonb_populate_record(null::public.profiles, p_profile);
  if v_profile.user_id is distinct from p_user_id then return 'invalid_profile'; end if;

  for v_consent_type in
    select unnest(array['privacy_policy'::public.consent_type, 'terms_conditions'::public.consent_type])
  loop
    select accepted into v_accepted
    from public.user_consents
    where user_id = p_user_id and consent_type = v_consent_type
    order by accepted_at desc, id desc
    limit 1;
    if found and not v_accepted then return 'consent_withdrawn'; end if;
  end loop;

  update public.onboarding_sessions
  set auth_user_id = p_user_id, converted_user_id = p_user_id
  where id = p_session_id;

  for v_consent_type in
    select unnest(array['privacy_policy'::public.consent_type, 'terms_conditions'::public.consent_type])
  loop
    if not exists (
      select 1 from public.user_consents
      where user_id = p_user_id and consent_type = v_consent_type
    ) then
      insert into public.user_consents (user_id, consent_type, accepted, document_version, language)
      values (
        p_user_id,
        v_consent_type,
        true,
        coalesce(nullif(p_consent_version, ''), '1.0'),
        coalesce(nullif(p_consent_language, ''), 'es')
      );
    end if;
  end loop;

  select * into v_existing_profile
  from public.profiles
  where user_id = p_user_id
  for update;
  if not found then
    insert into public.profiles (
      user_id, name, motivation, sex, age, height_cm, current_weight_kg,
      target_weight_kg, primary_goal, diet_preference, experience,
      training_continuity, training_technique, daily_activity, sleep_hours,
      sleep_quality, stress_level, days_per_week, session_duration_minutes,
      meal_count, training_place, training_equipment, workout_planning_mode,
      workout_distribution, workout_distribution_four, workout_distribution_five,
      workout_distribution_six, restrictions, food_restrictions, priorities,
      disliked_foods, preferred_meal_styles, meals_out_slots
    ) values (
      v_profile.user_id, v_profile.name, v_profile.motivation, v_profile.sex,
      v_profile.age, v_profile.height_cm, v_profile.current_weight_kg,
      v_profile.target_weight_kg, v_profile.primary_goal, v_profile.diet_preference,
      v_profile.experience, v_profile.training_continuity, v_profile.training_technique,
      v_profile.daily_activity, v_profile.sleep_hours, v_profile.sleep_quality,
      v_profile.stress_level, v_profile.days_per_week, v_profile.session_duration_minutes,
      v_profile.meal_count, v_profile.training_place, v_profile.training_equipment,
      v_profile.workout_planning_mode, v_profile.workout_distribution,
      v_profile.workout_distribution_four, v_profile.workout_distribution_five,
      v_profile.workout_distribution_six, v_profile.restrictions, v_profile.food_restrictions,
      v_profile.priorities, v_profile.disliked_foods, v_profile.preferred_meal_styles,
      v_profile.meals_out_slots
    );
    v_planning_mode := v_profile.workout_planning_mode;
  else
    v_planning_mode := v_existing_profile.workout_planning_mode;
  end if;

  if not exists (select 1 from public.body_measurements where user_id = p_user_id) then
    insert into public.body_measurements (user_id, weight_kg)
    values (p_user_id, coalesce(v_existing_profile.current_weight_kg, v_profile.current_weight_kg))
    on conflict (user_id, measured_at) do nothing;
  end if;

  update public.onboarding_sessions
  set status = 'converted'
  where id = p_session_id;

  return 'converted:' || coalesce(v_planning_mode, 'auto');
end;
$$;

revoke all on function public.convert_onboarding_session(uuid, uuid, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.convert_onboarding_session(uuid, uuid, jsonb, text, text) to service_role;
