create or replace function public.publish_checkin(
  p_user_id uuid, p_expected_profile jsonb, p_profile_update jsonb,
  p_snapshot jsonb, p_reason text, p_workout jsonb, p_nutrition jsonb
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_run_id uuid;
  v_workout_version uuid;
  v_nutrition_version uuid;
  v_day_id uuid;
  v_meal_id uuid;
  v_number integer;
  v_item jsonb;
  v_order bigint;
  v_progress jsonb;
begin
  perform 1 from public.users where id = p_user_id for update;
  if not found then return 'changed'; end if;
  select * into v_profile from public.profiles where user_id = p_user_id for update;
  if not found or to_jsonb(v_profile) is distinct from p_expected_profile then
    return 'changed';
  end if;
  if p_profile_update is null or jsonb_typeof(p_profile_update) <> 'object'
    or p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
    or p_reason not in ('goal_change', 'equipment_change', 'injury_change') then
    raise exception 'Invalid check-in';
  end if;
  if (p_workout is not null or p_nutrition is not null) and p_snapshot ? 'progress_snapshot' then
    select jsonb_build_object('measured_at', measured_at, 'weight_kg', weight_kg,
      'waist_cm', waist_cm, 'chest_cm', chest_cm, 'arm_cm', arm_cm, 'thigh_cm', thigh_cm)
      into v_progress from public.body_measurements
      where user_id = p_user_id order by measured_at desc limit 1;
    if coalesce(v_progress, 'null'::jsonb) is distinct from coalesce(p_snapshot->'progress_snapshot', 'null'::jsonb) then
      return 'changed';
    end if;
  end if;

  if p_workout is not null then
    perform 1 from public.workout_plans
      where id = (p_workout->>'plan_id')::uuid and user_id = p_user_id and active for update;
    if not found then return 'changed'; end if;
    if p_workout->>'version_id' is null then
      perform 1 from public.workout_plan_versions
        where workout_plan_id = (p_workout->>'plan_id')::uuid and active for update;
      if found then return 'changed'; end if;
    else
      perform 1 from public.workout_plan_versions
        where id = (p_workout->>'version_id')::uuid
          and workout_plan_id = (p_workout->>'plan_id')::uuid and active for update;
      if not found then return 'changed'; end if;
    end if;
    if jsonb_typeof(p_workout->'days') is distinct from 'array'
      or jsonb_array_length(p_workout->'days') not between 1 and 7 then
      raise exception 'Invalid check-in workout';
    end if;
  end if;
  if p_nutrition is not null then
    perform 1 from public.nutrition_plans
      where id = (p_nutrition->>'plan_id')::uuid and user_id = p_user_id and active for update;
    if not found then return 'changed'; end if;
    perform 1 from public.nutrition_plan_versions
      where id = (p_nutrition->>'version_id')::uuid
        and nutrition_plan_id = (p_nutrition->>'plan_id')::uuid and active for update;
    if not found then return 'changed'; end if;
    if jsonb_typeof(p_nutrition->'meals') is distinct from 'array'
      or jsonb_array_length(p_nutrition->'meals') not between 1 and 6 then
      raise exception 'Invalid check-in nutrition';
    end if;
  end if;

  update public.profiles set
    primary_goal = p_profile_update->>'primary_goal',
    experience = p_profile_update->>'experience',
    training_continuity = p_profile_update->>'training_continuity',
    training_technique = p_profile_update->>'training_technique',
    days_per_week = (p_profile_update->>'days_per_week')::smallint,
    workout_distribution = p_profile_update->>'workout_distribution',
    workout_distribution_four = p_profile_update->>'workout_distribution_four',
    workout_distribution_five = p_profile_update->>'workout_distribution_five',
    workout_distribution_six = p_profile_update->>'workout_distribution_six',
    session_duration_minutes = (p_profile_update->>'session_duration_minutes')::smallint,
    training_place = p_profile_update->>'training_place',
    training_equipment = nullif(p_profile_update->'training_equipment', 'null'::jsonb),
    restrictions = p_profile_update->'restrictions',
    food_restrictions = p_profile_update->'food_restrictions',
    priorities = p_profile_update->'priorities',
    workout_plan_review_needed = (p_profile_update->>'workout_plan_review_needed')::boolean,
    nutrition_plan_review_needed = (p_profile_update->>'nutrition_plan_review_needed')::boolean
  where user_id = p_user_id;

  if p_workout is null and p_nutrition is null then return 'profile_updated'; end if;

  insert into public.plan_generation_runs (user_id, run_type, status, input_snapshot, engine_version, completed_at)
    values (p_user_id, 'manual_regeneration', 'completed', p_snapshot, 'checkin-v1', now())
    returning id into v_run_id;

  if p_workout is not null then
    select coalesce(max(version_number), 0) + 1 into v_number
      from public.workout_plan_versions where workout_plan_id = (p_workout->>'plan_id')::uuid;
    insert into public.workout_plan_versions
      (workout_plan_id, generation_run_id, version_number, profile_snapshot, reason, active)
      values ((p_workout->>'plan_id')::uuid, v_run_id, v_number,
        p_snapshot || jsonb_build_object('workout_adaptations', p_workout->'adaptations'),
        p_reason::public.workout_plan_version_reason, false)
      returning id into v_workout_version;
    for v_item, v_order in select value, ordinality from jsonb_array_elements(p_workout->'days') with ordinality loop
      if length(trim(coalesce(v_item->>'name', ''))) not between 1 and 80
        or jsonb_typeof(v_item->'exercises') is distinct from 'array'
        or jsonb_array_length(v_item->'exercises') not between 1 and 12 then
        raise exception 'Invalid check-in workout day';
      end if;
      insert into public.workout_days (workout_plan_version_id, name, order_number)
        values (v_workout_version, trim(v_item->>'name'), v_order) returning id into v_day_id;
      insert into public.workout_exercises (workout_day_id, exercise_id, sets, repetitions, rest_seconds, order_number)
        select v_day_id, (exercise->>'exercise_id')::uuid,
          (exercise->>'sets')::smallint, exercise->>'repetitions', (exercise->>'restSeconds')::smallint, ordinal
        from jsonb_array_elements(v_item->'exercises') with ordinality as exercises(exercise, ordinal);
    end loop;
  end if;

  if p_nutrition is not null then
    select coalesce(max(version_number), 0) + 1 into v_number
      from public.nutrition_plan_versions where nutrition_plan_id = (p_nutrition->>'plan_id')::uuid;
    insert into public.nutrition_plan_versions
      (nutrition_plan_id, generation_run_id, version_number, profile_snapshot, calories,
       protein_grams, carbs_grams, fats_grams, meal_count, precision_mode, reason, active)
      values ((p_nutrition->>'plan_id')::uuid, v_run_id, v_number, p_snapshot,
        (p_nutrition->>'calories')::integer, (p_nutrition->>'proteinGrams')::numeric,
        (p_nutrition->>'carbsGrams')::numeric, (p_nutrition->>'fatsGrams')::numeric,
        (p_nutrition->>'mealCount')::smallint, 'precise',
        p_reason::public.workout_plan_version_reason, false)
      returning id into v_nutrition_version;
    for v_item, v_order in select value, ordinality from jsonb_array_elements(p_nutrition->'meals') with ordinality loop
      if jsonb_typeof(v_item->'items') is distinct from 'array'
        or jsonb_array_length(v_item->'items') = 0 then
        raise exception 'Invalid check-in meal';
      end if;
      insert into public.nutrition_meals (nutrition_plan_version_id, name, meal_order, suggested_time, target_calories)
        values (v_nutrition_version, v_item->>'name', v_order, (v_item->>'suggestedTime')::time,
          (v_item->>'targetCalories')::integer) returning id into v_meal_id;
      insert into public.nutrition_meal_items
        (meal_id, food_id, quantity_grams, role, alternative_group, substitution_group, weight_basis)
        select v_meal_id, (select id from public.foods_catalog where name = food->>'name'),
          (food->>'quantityGrams')::integer, food->>'role', food->>'alternativeGroup',
          food->>'alternativeGroup', food->>'weightBasis'
        from jsonb_array_elements(v_item->'items') as foods(food);
    end loop;
  end if;

  if p_workout is not null then
    update public.workout_plan_versions set active = false where id = (p_workout->>'version_id')::uuid;
    update public.workout_plan_versions set active = true where id = v_workout_version;
  end if;
  if p_nutrition is not null then
    update public.nutrition_plan_versions set active = false where id = (p_nutrition->>'version_id')::uuid;
    update public.nutrition_plan_versions set active = true where id = v_nutrition_version;
  end if;
  return 'published';
end;
$$;

revoke all on function public.publish_checkin(uuid, jsonb, jsonb, jsonb, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.publish_checkin(uuid, jsonb, jsonb, jsonb, text, jsonb, jsonb) to service_role;
