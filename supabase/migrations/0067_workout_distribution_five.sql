alter table public.profiles
  add column workout_distribution_five text not null default 'automatic',
  add constraint profiles_workout_distribution_five_check
    check (workout_distribution_five in ('automatic', 'muscle_groups', 'upper_lower_push_pull'));
