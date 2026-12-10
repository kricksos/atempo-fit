alter table public.profiles
  add column workout_distribution_six text not null default 'automatic',
  add constraint profiles_workout_distribution_six_check
    check (workout_distribution_six in ('automatic', 'muscle_groups', 'push_pull_legs'));
