alter table public.profiles
  add column workout_distribution text not null default 'full_body',
  add column workout_distribution_four text not null default 'automatic',
  add constraint profiles_workout_distribution_check
    check (workout_distribution in ('full_body', 'torso_leg_torso')),
  add constraint profiles_workout_distribution_four_check
    check (workout_distribution_four in ('automatic', 'full_body', 'muscle_groups'));
