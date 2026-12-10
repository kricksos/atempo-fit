# Ejercicios pendientes para rutinas

Estos movimientos habituales no figuraban en el catálogo de planificación automática consultado al preparar las rutinas. Están pendientes de revisión; esta lista no los incorpora ni habilita.

- Press de banca con mancuernas.
- Press de banca inclinado con mancuernas.
- Peso muerto rumano con mancuernas.
- Remo inclinado bilateral con dos mancuernas sin banco.
- Sentadilla dividida con mancuernas.

Antes de incorporarlos hay que comprobar que no existan con otro nombre, revisar técnica y material realmente necesario, nivel, músculos, restricciones y disponibilidad de ilustraciones aprobadas. No se deben tratar variantes parecidas como equivalentes sin revisar sus diferencias.

El **remo a una mano con mancuerna y apoyo en el muslo** es una ficha distinta. La [guía de Verywell Fit](https://www.verywellfit.com/one-arm-dumbbell-row-3120040) describe el apoyo de la mano libre en el muslo adelantado; clasifica el ejercicio como intermedio y contempla que principiantes lo hagan con poco peso. La ficha de Atempo lo ofrece como opción inicial con carga ligera, no como una validación para cualquier persona. Tras desplegar el código, la [migración 0065](../supabase/migrations/0065_add_thigh_supported_dumbbell_row.sql) lo incorpora al catálogo manual y al hueco de tracción de dos días. No requiere banco ni pared y no reutiliza la imagen del remo en banco.

## Referencias para la revisión

Estos programas se han consultado como referencias para reconstruir el catálogo; **los siguientes no se han incorporado ni validado en la aplicación**:

- [Cuerpo completo de tres días con mancuernas](https://www.muscleandstrength.com/workouts/3-day-full-body-dumbbell-workout): el autor lo presenta como principiante, para casa, con sesiones estimadas de 45 minutos. Incluye presses con mancuernas que deben revisarse frente al catálogo existente.
- [Torso/pierna de cuatro días con mancuernas](https://www.muscleandstrength.com/workouts/dumbbell-only-upper-lower-workout-routine): el autor indica sesiones de 45–60 minutos y descanso entre sesiones del mismo tipo. Hay que comprobar los ejercicios, el banco y los sustitutos antes de adaptarlo.
- [Cuerpo completo de tres días con máquinas y mancuernas](https://www.muscleandstrength.com/workouts/3-day-full-body-planet-fitness-workout): el autor indica 45–70 minutos y material de gimnasio. La disponibilidad de algunos presses y dominadas asistidas requiere revisión.
- [Torso/pierna de cuatro días con máquinas y mancuernas](https://www.muscleandstrength.com/workouts/4-day-upper-lower-planet-fitness-workout): el autor indica 45–70 minutos y recomienda experiencia previa con su programa de tres días.
- [Revisión sobre rutinas divididas y de cuerpo completo](https://doi.org/10.1519/JSC.0000000000004774): cuando se iguala el volumen, no encontró diferencias significativas en fuerza o hipertrofia; la división puede elegirse según la disponibilidad.
- [Revisión sobre variación de ejercicios](https://doi.org/10.1519/JSC.0000000000004258): no justifica cambiar ejercicios constantemente; la variación debe tener un propósito.

Un programa publicado no demuestra que sea apropiado para todas las personas. Antes de ofrecer una adaptación hay que documentar las diferencias con la fuente, comprobar los ejercicios disponibles y solicitar revisión profesional. No deben generarse versiones cortas eliminando complementos automáticamente ni suponerse que las estimaciones originales se cumplen en la aplicación.

## Primeras adaptaciones incorporadas

Las propuestas de dos días de cuerpo completo y cuatro días de torso/pierna parten de Pedersen, Fimland, Schoenfeld, Iversen, Cumming, Jensen, Saeterbakken y Andersen (2022), [ensayo de rutinas divididas y de cuerpo completo](https://doi.org/10.1186/s13102-022-00481-7), publicado bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El ensayo completado por 44 mujeres jóvenes sin entrenamiento de fuerza reciente comparó dos sesiones de cuerpo completo con cuatro sesiones alternas de pierna y torso, con el mismo volumen semanal y al menos 48 horas entre sesiones del mismo grupo. La mayor parte de las sesiones fueron supervisadas. Esta población y el contexto limitan la generalización.

Son **adaptaciones**, no reproducciones ni rutinas validadas individualmente: se sustituyen el peso muerto con piernas rígidas por rumano con pesa rusa, el hip thrust por puente sin carga, el press de banca con peso libre por máquina y el curl en polea por máquina. Los ejercicios de brazos se realizan por separado en vez de en superserie y la aplicación usa 8-12 repeticiones, no la progresión por fases de 12, 10 y 8 repeticiones del estudio. No prescribe las cargas ni reproduce la supervisión. Como el protocolo original, no incluyen trabajo directo específico de hombros, gemelos o core. Todos los ejercicios son obligatorios para activarlas y no tienen sustituciones automáticas. Las estimaciones de tiempo son propias y no corresponden a sesiones cronometradas del estudio. Estas opciones todavía no participan en el selector automático, que conserva las bases existentes.

## Ampliación de adaptaciones de estudios

- **Dos días en casa y en gimnasio:** estructura de la primera fase de Giannopoulos y colaboradores, [Nutrients (2025)](https://doi.org/10.3390/nu17071265), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El estudio piloto incluyó 11 hombres sin experiencia y describió grupos de ejercicios, pero no listas cerradas por sesión. La selección concreta, descansos y variantes domésticas son propias; no se reproducen las fases posteriores ni el plan nutricional.
- **Tres días en gimnasio:** torso, pierna y cuerpo completo basados en Okut y colaboradores, [Nutrients (2025)](https://doi.org/10.3390/nu17132088), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El ensayo incluyó 30 hombres jóvenes entrenados; se concretan variantes y se sustituye la dominada por jalón. No se reproduce la programación de cargas ni la suplementación.
- **Cuatro días en gimnasio:** torso/pierna y cuerpo completo basados en Johnsen y van den Tillaar, [PeerJ (2021)](https://doi.org/10.7717/peerj.10781), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Los participantes fueron 21 hombres entrenados. Se concretan variantes, se usa un rango fijo de repeticiones en los movimientos principales y descansos propios en vez de la periodización de cargas del ensayo.

En las cinco adaptaciones todos los ejercicios son obligatorios; si falta uno o es incompatible, se bloquea la activación. La aplicación no reproduce la supervisión ni acredita la eficacia de las adaptaciones para cada usuario. Las nuevas opciones son de selección manual; el selector automático conserva las bases previas.

## Adaptaciones avanzadas

Las versiones de dos y cuatro días se basan en Arazi, Asadi, Gentil, Ramírez-Campillo, Jahangiri, Ghorbani, Hackney y Zouhal, [PeerJ (2021)](https://doi.org/10.7717/peerj.10537), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El ensayo comparó dos y cuatro sesiones con volumen equivalente en hombres jóvenes que llevaban al menos dos años entrenando, sin lesiones y con supervisión. La clasificación avanzada es una decisión orientativa de producto, no una conclusión sobre el nivel universal del programa.

Se concretan variantes y se cambia la extensión de tríceps tumbado por una con mancuerna y el press militar por uno con mancuernas. Se usa 8-10 repeticiones en lugar de la secuencia individual de cada serie; no se reproducen las pruebas, cargas porcentuales, progresión ni supervisión. No hay trabajo directo específico de core ni gemelos. Las tarjetas de estas adaptaciones suman un margen orientativo de 20 minutos a la estimación común para descansos entre ejercicios y calentamientos; aun así pueden quedarse cortas por las esperas y diferencias individuales.

La versión de dos días requiere sesiones largas y es solo manual. La de cuatro puede proponerse automáticamente bajo las condiciones conservadoras descritas en el README, sin recortes ni sustituciones y con confirmación; ambas siguen pendientes de revisión profesional. Los datos autodeclarados no garantizan la idoneidad ni la recuperación. No se atribuyen a las adaptaciones los resultados del ensayo.

## Alternativa inicial de tres días

La propuesta de gimnasio se inspira en los seis patrones por sesión descritos por Dow, Hernandez y Johnston, [Physiological Reports (2025)](https://doi.org/10.14814/phy2.70219), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El ensayo asignó 20 adultos sedentarios sanos a intervención o control y proporcionó instrucción y seguimiento por vídeo. Las tres sesiones semanales se separaban por al menos un día completo de descanso.

El artículo no publica una lista cerrada por sesión: los seis ejercicios concretos y su orden son elecciones de Atempo Fit, no una reproducción. La propuesta conserva los seis patrones sin recortar ejercicios y usa dos series de 8-12 repeticiones como punto de partida más reducido que las tres a cuatro series y la progresión de 12 a 6 repeticiones del ensayo. Los descansos de 90 segundos son propios; tampoco se reproducen las cargas, progresión ni supervisión. No incluye trabajo directo específico de gemelos ni core. El volumen de empuje y tirón se repite tres veces por semana, por lo que su tolerancia y progresión deben valorarse individualmente.

El tiempo añade diez minutos orientativos a la estimación común, sin garantizar que cubra todos los calentamientos y esperas. Esta opción solo está disponible manualmente y exige que todos los ejercicios sean compatibles; está pendiente de revisión profesional y no ha sido validada para los usuarios de la aplicación.

La alternativa corta para casa se basa en Connelly, Gray, Rosaini y Ryde, [Scientific Reports (2025)](https://doi.org/10.1038/s41598-025-27567-9), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El piloto incluyó 50 trabajadores híbridos poco entrenados, principalmente mujeres, durante cuatro semanas; las sesiones eran de cuatro ejercicios, tres veces por semana, con dos series iniciales y después tres. Se eligen variantes publicadas de sentadilla y flexiones, y se sustituye el peso muerto con banda por bisagra con mancuernas hasta las rodillas. La adaptación necesita banda y mancuernas, fija dos series y descansos de 60 segundos y no reproduce el aumento de series, seguimiento ni instrucciones del ensayo. Por tanto no debe confundirse con el programa original.

Son cuatro movimientos básicos, una opción inicial y breve, no una rutina completa para cualquier objetivo. No hay trabajo directo específico de hombros, brazos, gemelos o core. La estimación de la aplicación añade cinco minutos orientativos, no garantiza la duración y no es la medición del estudio. Solo se ofrece manualmente, con todos los ejercicios obligatorios y pendiente de revisión profesional.

## Fuentes adicionales aún no incorporadas

- [Liu y colaboradores (2026)](https://doi.org/10.7717/peerj.20778): cinco ejercicios tres veces por semana, cuatro series cada uno, en hombres universitarios sin experiencia y con supervisión. El volumen y la sustitución de varias máquinas Smith requieren revisión antes de ofrecer una adaptación.
- [Pourabbas y colaboradores (2021)](https://doi.org/10.3390/nu13030948): cuatro días alternos de torso/pierna con un volumen elevado, supervisión y detalles de programación que requieren aclaración. No se ofrece como rutina general ni se han eliminado ejercicios para hacerla encajar.
- [Ma y colaboradores (2025)](https://doi.org/10.7717/peerj.20492): cuatro ejercicios de fuerza combinados con intervalos de alta intensidad en hombres jóvenes sin entrenamiento. No se ha separado el componente de fuerza para atribuirle los resultados del programa combinado.
