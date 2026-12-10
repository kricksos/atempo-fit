# Generación de rutinas: reglas y estado

## Alcance

Esta guía describe el comportamiento local probado, no un despliegue. Las reglas son heurísticas de planificación, no una valoración clínica ni una garantía de que una rutina sea adecuada para una persona concreta. Las cifras de la auditoría se refieren a perfiles sintéticos, no a usuarios reales.

Todavía hay sesiones cortas y cobertura incompleta con catálogos limitados o restricciones; fuera de la matriz también pueden reducirse días o rechazarse la generación. Hay que revisar profesionalmente estas situaciones y ampliar las opciones útiles antes de dar por resuelto el ajuste de todos los casos.

## Datos de entrada y material

- Se consideran lugar, material, experiencia, continuidad, técnica declarada, objetivo, días, minutos, restricciones y hasta dos prioridades musculares.
- En casa, **«Sin material» incluye botellas o garrafas de agua**. Una mochila no se presupone. Para otro material elegido explícitamente se comprueban las opciones seleccionadas: por ejemplo, elegir bandas no añade automáticamente las garrafas; para usar ambas hay que seleccionarlas.
- Los recipientes deben ser resistentes, estar bien cerrados y ofrecer un agarre firme; la carga debe poder controlarse. La mochila, cuando se seleccione, debe tener asas firmes y una carga asegurada.
- Gimnasio usa un conjunto predefinido que debe contrastarse con el material real. Solo se consideran ejercicios del catálogo disponible y aprobado cuyos requisitos se pueden verificar. La generación de entrenamiento falla expresamente si el catálogo está vacío.
- Las migraciones [0070](../supabase/migrations/0070_home_equipment_exercises.sql) y [0071](../supabase/migrations/0071_more_home_equipment_exercises.sql) preparan siete y seis fichas domésticas. No se deben aplicar a la base compartida sin autorización y coordinación del despliegue.
- Hay doce ilustraciones domésticas de dos posiciones preparadas localmente; la elevación lateral con recipiente queda sin imagen hasta contar con una representación revisada. Las imágenes generadas con IA no son una guía técnica ni una validación profesional.

## Distribución y orden

- Se consideran de dos a seis sesiones. Tres días admite cuerpo completo o torso-pierna-torso; cuatro, automática, cuerpo completo o grupos musculares; cinco, automática, grupos o torso-pierna-empuje-tracción-pierna; seis, automática, grupos o empuje-tracción-piernas.
- Las plantillas se resuelven frente al catálogo y los filtros. Se intenta mantener los patrones y grupos de la distribución, variar ejercicios y utilizar resistencia cuando está disponible. Si faltan movimientos, grupos o el énfasis de piernas, se indica.
- En la ruta habitual de cuatro a seis días, cuando una sesión pierde sus ejercicios principales se reconstruye esa sesión con candidatos compatibles, conservando las demás, en vez de sustituirla automáticamente por una plantilla preparada repetida. Las restricciones pueden llevar a la ruta de adaptación general y, si falta material, la distribución resultante sigue pudiendo quedar incompleta.
- Las variantes de flexiones son ejercicios distintos y pueden coincidir en una sesión cuando superan los filtros y criterios de selección. «Flexiones» y «Flexiones de pecho» se consideran nombres del mismo ejercicio; la familia de movimiento se sigue utilizando para advertir de repeticiones entre sesiones, no para excluir sus variantes.
- Al intentar completar la duración, la ruta habitual penaliza progresivamente concentrar ejercicios en un grupo, teniendo en cuenta el tiempo ya ocupado. Esto permite añadir más variantes que antes, pero todavía puede dejar sesiones cortas o concentrar demasiado volumen y necesita más revisión.
- Las prioridades influyen en la selección, el orden y las series, pero no garantizan cobertura. Si es necesario se propone otra distribución, priorizando conservar los días solicitados y permitiendo reutilizar ejercicios compatibles; con opciones insuficientes pueden reducirse días o rechazarse la generación. No se deben inventar ejercicios ni crear sesiones vacías.
- El orden automático coloca primero los movimientos principales, después los demás grupos grandes, los accesorios y por último el core. Dentro de cada categoría se adelantan las prioridades. No se modifica el orden de las rutinas manuales o de estudio.
- La plantilla avanzada de estudio existente contiene ejercicios de dos series: por ello no se selecciona automáticamente con la regla actual de tres a cuatro. Sigue disponible como rutina preparada manual, sin alterar el protocolo del estudio. Cuando procede, el generador informa de que propone una base anterior.

## Series, tiempo y recuperación

- Las rutinas automáticas generadas con catálogo empiezan con tres series por ejercicio y pueden subir a cuatro, también en principiantes. Excepcionalmente, una sesión de dos o tres ejercicios que inicialmente queda por debajo del 80 % del tiempo puede recibir una quinta serie en ejercicios que ya tengan cuatro, si no queda otra opción compatible del mismo grupo, ese grupo no aparece en sesiones vecinas ni en el cierre del ciclo, la serie mejora la duración sin superar el margen y el grupo no es core ni zona lumbar. Se muestra un aviso y se requiere confirmación; esto no acredita que la carga sea apropiada. La progresión automática posterior no añade una quinta serie. Las rutinas manuales conservan sus propias series.
- No existe un cupo rígido de series por músculo y semana, ni un presupuesto fijo de series diarias que recorte automáticamente otros días. El reparto intenta considerar variedad, prioridad, movimientos repetidos y recuperación. En adaptaciones con restricciones se penaliza añadir ejercicios solo para completar tiempo cuando el grupo aparece también en sesiones vecinas; no se prohíbe repetir el grupo ni el ejercicio entre sesiones. No se añaden abdominales sin prioridad como mero relleno ilimitado: en sesiones divididas se limita su incorporación complementaria, salvo sesiones centradas en core; en la distribución adaptada se incluye como máximo un ejercicio directo de core por sesión salvo que sea una prioridad.
- Se muestran señales orientativas al superar 18 series en una sesión de base principiante o 24 en otra base; por semana se señala más de 12 o 20 series directas por músculo, respectivamente. Son umbrales de aviso, **no límites clínicos ni objetivos**. No calculan completamente el trabajo indirecto ni la recuperación individual y no bloquean la selección por sí solos.
- La estimación suma cinco minutos de calentamiento, 45 segundos de preparación por ejercicio, 45 segundos por serie y descansos entre series. Los ejercicios identificados como unilaterales usan 90 segundos por serie; también se considera por ambos lados la zancada atrás con mochila. El cardio es adicional.
- El descanso automático suele ser de 60 segundos; en algunos ejercicios para pérdida de grasa se usan 45. Se admite hasta un 10 % por encima del tiempo estimado y, si se supera el tiempo indicado, se muestran los minutos estimados y se requiere confirmación antes de publicar, incluso con lesiones. En la ruta habitual se avisa de sesiones inferiores al 80 % cuando se han indicado al menos 30 minutos; la ruta adaptada también las señala. Un aviso no alarga por sí mismo la sesión.
- Los días son una secuencia y no necesariamente días consecutivos. En propuestas adaptadas o con restricciones se advierte si las sesiones vecinas o el cierre del ciclo comparten músculos principales o patrones de movimiento. Las señales no garantizan descanso suficiente ni sustituyen el criterio profesional.

## Lesiones, propuestas y rutinas manuales

- La generación automática aplica los filtros registrados de material, nivel y restricciones. Con lesión de hombro excluye deltoides principales, ejercicios sin músculo principal identificado y fichas etiquetadas con esa restricción. Otros movimientos pueden implicar el hombro; los filtros no identifican la lesión concreta ni garantizan seguridad.
- Ante lesiones o molestias se recomienda revisar la propuesta con un profesional sanitario y detenerse ante dolor o síntomas.
- Las rutinas preparadas activadas manualmente **no** se filtran ni sustituyen por lesiones. Sí se comprueban otros requisitos y se muestra una advertencia. Una rutina manual editada conserva su origen; una versión regenerada automáticamente puede identificarse por sus adaptaciones guardadas.
- Las propuestas conservan avisos y duración estimada por sesión. La reducción de días, cobertura incompleta, sesiones muy cortas, repetición que requiere revisar la recuperación, exceso de tiempo o señales de carga exigen revisar y confirmar la propuesta antes de publicarla. Tras confirmarla se puede activar; la confirmación no equivale a una revisión profesional.
- En el bloque de lesiones de Entrenamiento, las rutinas automáticas indican que las restricciones pueden limitar la selección y que la recuperación no se ha evaluado individualmente. Se enumeran los grupos sin trabajo directo registrados y se mantienen disponibles los detalles de revisión de la versión activa.

## Auditoría local

La matriz consultó el catálogo compartido **solo en lectura** y completó en memoria siete fichas de 0070 ausentes en esa consulta; las seis de 0071 ya estaban presentes. Así se probaron 203 ejercicios disponibles para el planificador. La simulación no demuestra que esas siete fichas estén desplegadas.

Se ejecutaron **7.920 escenarios**: 11 situaciones de material, dos niveles, diez distribuciones, tres duraciones y doce conjuntos de restricciones. El perfil sintético tenía 30 años, objetivo de ganancia muscular y ninguna prioridad. Se comprobaron compatibilidad, sesiones no vacías, tres a cinco series, tamaño de la sesión y aviso de quinta serie, margen de duración y avisos de reducción o énfasis cuando correspondía.

- No hubo reducciones de días ni bloqueos por falta de ejercicios dentro de esta matriz. Esto no demuestra que las propuestas sean completas o apropiadas: 7.909 escenarios incluyeron algún aviso.
- De 34.848 sesiones generadas, 7.298 quedaron por debajo del 80 % del tiempo indicado. Entre las 2.904 sesiones de escenarios sin restricciones, fueron 244. Estas cifras cuentan sesiones, no personas.
- Los máximos observados llegaron a 44 series directas de pecho o de glúteos en escenarios distintos. Son señales para investigar, no objetivos ni umbrales clínicos; la matriz no valida la recuperación individual.
- En una consulta adicional del catálogo real sin fichas simuladas, el perfil principiante de casa sin material y seis días de 60 minutos conserva los seis días y no repite tres veces la misma plantilla. Sin embargo, una sesión queda en 27 minutos y faltan ejercicios directamente clasificados como espalda, isquiotibiales, bíceps y gemelos; también se señalan 30 series directas de pecho. No es una rutina completa ni validada clínicamente.

Las pruebas focalizadas cubren material, filtros de hombro, prioridades, variedad, progresión, presentación de duración, catálogo vacío, confirmaciones en las rutas de generación y check-in, y mantenimiento de rutinas preparadas manuales. Para repetir:

```powershell
npx.cmd tsx scripts\test-training-equipment.ts
npx.cmd tsx scripts\test-home-exercise-catalog.ts
npx.cmd tsx scripts\test-workout-planner.ts
npx.cmd tsx scripts\test-workout-templates.tsx
npx.cmd tsx scripts\test-workout-adaptation.tsx
node --import tsx scripts\test-generation-adaptation.cjs
node --import tsx scripts\test-checkin-adaptation.cjs
node --import tsx scripts\test-adjustment-scope.cjs
npx.cmd tsx scripts\audit-planning-coverage.ts --simulate-0051 --simulate-0052 --simulate-home-equipment --selected-distributions
npm.cmd run typecheck
```

La auditoría requiere configuración de acceso al catálogo, pero no escribe datos. Debe repetirse al modificar el catálogo o el generador. Falta revisión profesional de ejercicios e ilustraciones y de los escenarios cortos, repetitivos o con cobertura incompleta.

## Archivos principales

- [Planificador automático](../src/features/planning/workout-planner.ts), [compatibilidad](../src/features/planning/workout-compatibility.ts), [patrones](../src/features/planning/movement-patterns.ts) y [estimación](../src/features/planning/strength-estimate.ts).
- [Plantillas y revisión manual](../src/lib/workout-templates.ts), [catálogo automático](../src/lib/exercise-catalog.ts) y [material](../src/lib/exercise-equipment.ts).
- [Auditoría](../scripts/audit-planning-coverage.ts), [fichas simuladas](../scripts/home-equipment-exercise-fixtures.ts) y [preparación de ilustraciones](../scripts/prepare-generated-illustrations.mjs).
