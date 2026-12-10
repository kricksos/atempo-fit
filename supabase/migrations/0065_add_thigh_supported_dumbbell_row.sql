-- Deploy the code and illustration files before adding this automatic exercise.
insert into public.exercises
  (name, description, category, difficulty, equipment_required, restrictions, muscle_groups, primary_muscle, is_momentum_approved)
values (
  'Remo a una mano con mancuerna y apoyo en el muslo',
  'Empieza con una mancuerna ligera. Adelanta el pie contrario a la mancuerna, flexiona ligeramente esa rodilla e inclina el tronco desde la cadera. Apoya la mano libre en el muslo adelantado, por encima de la rodilla. Lleva el codo hacia la cadera sin girar el tronco, baja con control y repite por el otro lado.',
  'strength', 'beginner', '["dumbbell"]',
  '["back_injury","hip_injury","knee_injury","shoulder_injury","elbow_injury","wrist_injury"]',
  '["lats","biceps","traps"]', 'lats', true
)
on conflict (name) do nothing;
