-- Deploy the code recognizing the equipment and displaying the illustrations first.
insert into public.exercises
  (name, description, category, difficulty, equipment_required, restrictions, muscle_groups, primary_muscle, is_momentum_approved, media_source)
values
  ('Press de pecho en el suelo a un brazo con botella de agua',
   'Túmbate boca arriba con las rodillas flexionadas. Sujeta una botella pequeña, resistente y bien cerrada con una mano; empújala hacia arriba y baja el brazo con control hasta apoyar suavemente el codo. Repite por cada lado con una carga que puedas controlar.',
   'strength', 'beginner', '["water_containers"]', '["shoulder_injury","elbow_injury","wrist_injury"]', '["pectorals","triceps","deltoids"]', 'pectorals', true, 'atempo-home-equipment'),
  ('Press de hombros a un brazo con botella de agua',
   'De pie, sujeta una botella pequeña, resistente y bien cerrada junto al hombro. Empújala hacia arriba sin arquear la espalda y vuelve a bajarla con control. Repite por cada lado con una carga ligera.',
   'strength', 'beginner', '["water_containers"]', '["shoulder_injury","elbow_injury","wrist_injury"]', '["deltoids","triceps","core"]', 'deltoids', true, 'atempo-home-equipment'),
  ('Extensión de tríceps con botella de agua',
   'De pie, sujeta con ambas manos una botella pequeña, resistente y bien cerrada. Con los brazos junto a la cabeza, flexiona los codos para bajar la botella detrás de ella y extiéndelos de forma controlada. Utiliza una carga ligera y un agarre seguro.',
   'strength', 'beginner', '["water_containers"]', '["shoulder_injury","elbow_injury","wrist_injury"]', '["triceps"]', 'triceps', true, 'atempo-home-equipment'),
  ('Zancada atrás con mochila',
   'Ponte una mochila resistente, bien ajustada y con la carga asegurada. Da un paso atrás, flexiona ambas rodillas hasta donde puedas mantener el equilibrio y vuelve a la posición inicial. Repite por cada lado y empieza con poco peso.',
   'strength', 'beginner', '["backpack"]', '["knee_injury","hip_injury","ankle_injury","back_injury"]', '["quadriceps","glutes","core"]', 'quadriceps', true, 'atempo-home-equipment'),
  ('Puente de glúteos con mochila',
   'Túmbate boca arriba con las rodillas flexionadas y los pies apoyados. Sujeta con ambas manos una mochila resistente y bien cerrada sobre la pelvis. Eleva la cadera de forma controlada y vuelve a bajarla sin arquear la espalda.',
   'strength', 'beginner', '["backpack"]', '["back_injury","hip_injury"]', '["glutes","hamstrings","core"]', 'glutes', true, 'atempo-home-equipment'),
  ('Elevación de gemelos de pie con mochila',
   'Ponte una mochila resistente, bien ajustada y con la carga asegurada. De pie, eleva los talones manteniendo el equilibrio y bájalos despacio. Empieza con poco peso y realiza el movimiento sobre una superficie firme.',
   'strength', 'beginner', '["backpack"]', '["ankle_injury"]', '["calves"]', 'calves', true, 'atempo-home-equipment')
on conflict (name) do nothing;
