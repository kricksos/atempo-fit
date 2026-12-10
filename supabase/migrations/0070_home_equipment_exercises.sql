-- Deploy the code recognizing water_containers and showing these instructions first.
-- These exercises have no visual demonstration; their descriptions remain visible in the workout.
insert into public.exercises
  (name, description, category, difficulty, equipment_required, restrictions, muscle_groups, primary_muscle, is_momentum_approved, media_source)
values
  ('Sentadilla con mochila al pecho',
   'Sujeta una mochila resistente y bien cerrada contra el pecho, con la carga asegurada. Flexiona caderas y rodillas de forma controlada y vuelve a levantarte. Empieza con poco peso.',
   'strength', 'beginner', '["backpack"]', '["knee_injury","hip_injury","back_injury","shoulder_injury"]', '["quadriceps","glutes","core"]', 'quadriceps', true, 'atempo-home-equipment'),
  ('Peso muerto rumano con mochila',
   'Sujeta una mochila resistente y bien cerrada por sus asas, delante de los muslos. Con las rodillas ligeramente flexionadas, lleva la cadera atrás y baja la mochila cerca del cuerpo hasta donde puedas mantener el control. Vuelve a erguirte.',
   'strength', 'beginner', '["backpack"]', '["back_injury","hip_injury","knee_injury","wrist_injury"]', '["hamstrings","glutes","lower_back","core"]', 'hamstrings', true, 'atempo-home-equipment'),
  ('Sentadilla con recipiente de agua',
   'Sujeta con ambas manos una botella o garrafa bien cerrada y de agarre firme cerca del pecho. Flexiona caderas y rodillas de forma controlada y vuelve a levantarte. Usa un recipiente y un peso que puedas controlar.',
   'strength', 'beginner', '["water_containers"]', '["knee_injury","hip_injury","back_injury","shoulder_injury"]', '["quadriceps","glutes","core"]', 'quadriceps', true, 'atempo-home-equipment'),
  ('Bisagra de cadera con recipiente de agua',
   'Sujeta con ambas manos una botella o garrafa bien cerrada y de agarre firme delante de los muslos. Con las rodillas ligeramente flexionadas, lleva la cadera atrás y baja el recipiente cerca del cuerpo hasta donde puedas mantener el control. Vuelve a erguirte.',
   'strength', 'beginner', '["water_containers"]', '["back_injury","hip_injury","knee_injury","wrist_injury"]', '["hamstrings","glutes","lower_back","core"]', 'hamstrings', true, 'atempo-home-equipment'),
  ('Remo a una mano con recipiente de agua y apoyo en el muslo',
   'Sujeta una botella o garrafa bien cerrada con una mano. Adelanta el pie contrario, inclina el tronco desde la cadera y apoya la mano libre en el muslo adelantado. Lleva el codo hacia la cadera sin girar el tronco y baja con control. Repite las repeticiones por cada lado.',
   'strength', 'beginner', '["water_containers"]', '["back_injury","hip_injury","knee_injury","shoulder_injury","elbow_injury","wrist_injury"]', '["lats","biceps","traps"]', 'lats', true, 'atempo-home-equipment'),
  ('Curl de bíceps a un brazo con recipiente de agua',
   'De pie, sujeta una botella pequeña o un recipiente bien cerrado con agarre firme. Flexiona el codo para acercarlo al hombro y baja despacio, manteniendo el brazo junto al cuerpo. Repite las repeticiones por cada lado.',
   'strength', 'beginner', '["water_containers"]', '["elbow_injury","wrist_injury"]', '["biceps","forearms"]', 'biceps', true, 'atempo-home-equipment'),
  ('Elevación lateral a un brazo con recipiente de agua',
   'De pie, sujeta una botella pequeña y bien cerrada con agarre firme. Eleva el brazo hacia un lado de forma controlada y baja despacio sin balancearte. Repite las repeticiones por cada lado.',
   'strength', 'beginner', '["water_containers"]', '["shoulder_injury","elbow_injury","wrist_injury"]', '["deltoids"]', 'deltoids', true, 'atempo-home-equipment')
on conflict (name) do nothing;
