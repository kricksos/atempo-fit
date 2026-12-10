import { loadEnvConfig } from "@next/env";
import illustrationCatalog from "../data/illustration-library/catalog.json";
import mapping from "../data/illustration-library/candidate-mapping.json";
import { generateInitialPlan, isPlanningExerciseCompatible, PlanningAvailabilityError } from "../src/features/planning/engine";
import { estimateStrengthSeconds } from "../src/features/planning/workout-planner";
import { buildPlanningExerciseCatalog } from "../src/lib/exercise-catalog";
import { normalizeSummaryMuscle } from "../src/lib/exercise-muscles";
import { gymEquipmentPreset, homeEquipmentOptions, type ExerciseEquipment } from "../src/lib/exercise-equipment";
import { createAdminClient } from "../src/lib/supabase/admin";
import { homeExerciseFixtures } from "./home-exercise-fixtures";
import { moreHomeExerciseFixtures } from "./more-home-exercise-fixtures";
import { homeEquipmentExerciseFixtures } from "./home-equipment-exercise-fixtures";

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--simulate-0051" && arg !== "--simulate-0052" && arg !== "--simulate-home-equipment" && arg !== "--selected-distributions")) throw new Error("Uso: npx tsx scripts/audit-planning-coverage.ts [--simulate-0051] [--simulate-0052] [--simulate-home-equipment] [--selected-distributions]");
  loadEnvConfig(process.cwd());
  const { data, error, count } = await createAdminClient().from("exercises")
    .select("id, name, description, primary_muscle, muscle_groups, difficulty, equipment_required, restrictions, media_source, is_momentum_approved", { count: "exact" })
    .order("name");
  if (error) throw error;
  if (!data || count !== data.length) throw new Error("No se ha podido cargar el catálogo completo.");
  const simulated = [
    ...(args.includes("--simulate-0051") ? homeExerciseFixtures : []),
    ...(args.includes("--simulate-0052") ? moreHomeExerciseFixtures : []),
    ...(args.includes("--simulate-home-equipment") ? homeEquipmentExerciseFixtures : []),
  ];
  const missingFixtures = simulated.filter((fixture) => !data.some((row) => row.name === fixture.name));
  const catalog = buildPlanningExerciseCatalog([...data, ...missingFixtures]);
  const byName = new Map(catalog.map((exercise) => [exercise.name, exercise]));
  const measuredGroups = ["quadriceps", "pectorals", "lats", "hamstrings", "core", "biceps", "triceps", "deltoids", "glutes", "calves", "lower_back"];
  const equipmentScenarios: Array<{ name: string; place: string; equipment: ExerciseEquipment[] }> = [
    { name: "Casa sin material", place: "Casa", equipment: [] },
    { name: "Casa con mancuernas", place: "Casa", equipment: ["dumbbell"] },
    { name: "Casa con mancuernas y mochila", place: "Casa", equipment: ["dumbbell", "backpack"] },
    { name: "Casa con mochila", place: "Casa", equipment: ["backpack"] },
    { name: "Casa con garrafas", place: "Casa", equipment: ["water_containers"] },
    { name: "Casa con mochila y garrafas", place: "Casa", equipment: ["backpack", "water_containers"] },
    { name: "Casa con mancuernas y garrafas", place: "Casa", equipment: ["dumbbell", "water_containers"] },
    { name: "Casa con bandas", place: "Casa", equipment: ["resistance_band"] },
    { name: "Casa con equipo mostrado", place: "Casa", equipment: ["dumbbell", "ez_bar", "bench", "incline_bench", "pull_up_bar"] },
    { name: "Casa con todo el material seleccionable", place: "Casa", equipment: homeEquipmentOptions.map((option) => option.value) },
    { name: "Gimnasio equipado", place: "Gimnasio", equipment: gymEquipmentPreset() },
  ];
  const base = { sex: "male" as const, age: 30, heightCm: 178, weightKg: 80, goal: "Ganar masa muscular", mealCount: 4 };
  const restrictionScenarios = [
    { name: "sin restricciones", values: [] },
    { name: "restricción de rodilla", values: ["knee_injury"] },
    { name: "restricción de hombro", values: ["shoulder_injury"] },
    { name: "restricción de espalda", values: ["back_injury"] },
    { name: "restricción de cadera", values: ["hip_injury"] },
    { name: "restricción de codo", values: ["elbow_injury"] },
    { name: "restricción de tobillo", values: ["ankle_injury"] },
    { name: "restricción de cuello", values: ["neck_injury"] },
    { name: "restricción de muñeca", values: ["wrist_injury"] },
    { name: "restricciones de hombro y rodilla", values: ["shoulder_injury", "knee_injury"] },
    { name: "restricciones de rodilla y espalda", values: ["knee_injury", "back_injury"] },
    { name: "restricciones de hombro, rodilla y espalda", values: ["shoulder_injury", "knee_injury", "back_injury"] },
  ];
  const variants = args.includes("--selected-distributions") ? [
    { daysPerWeek: 2 },
    { daysPerWeek: 3, workoutDistribution: "full_body" as const },
    { daysPerWeek: 3, workoutDistribution: "torso_leg_torso" as const },
    { daysPerWeek: 4, workoutDistributionFour: "full_body" as const },
    { daysPerWeek: 4, workoutDistributionFour: "muscle_groups" as const },
    { daysPerWeek: 5, workoutDistributionFive: "muscle_groups" as const },
    { daysPerWeek: 5, workoutDistributionFive: "upper_lower_push_pull" as const },
    { daysPerWeek: 6 },
    { daysPerWeek: 6, workoutDistributionSix: "muscle_groups" as const },
    { daysPerWeek: 6, workoutDistributionSix: "push_pull_legs" as const },
  ] : [2, 3, 4, 5, 6].map((daysPerWeek) => ({ daysPerWeek }));
  const results = equipmentScenarios.map((scenario) => {
    const levels = ["Nunca he entrenado", "Entre 1 y 3 años"].map((experience) => {
      const beginner = experience === "Nunca he entrenado";
      const available = catalog.filter((exercise) => isPlanningExerciseCompatible(exercise, [], scenario.equipment, beginner));
      const counts: Record<string, number> = {};
      for (const exercise of available) {
        const key = exercise.primaryMuscle ?? "sin clasificar";
        counts[key] = (counts[key] ?? 0) + 1;
      }
      const cases = { full: 0, adapted: 0, reduced: 0, blocked: 0 };
      const byRestriction = Object.fromEntries(restrictionScenarios.map((item) => [item.name, { full: 0, adapted: 0, reduced: 0, blocked: 0 }]));
      const pending: Record<string, number> = {};
      const missingDirect: Record<string, number> = {};
      const maximumDirectSets: Record<string, number> = {};
      const maximumDirectFrequency: Record<string, number> = {};
      const durationResults = { sessions: 0, under80Percent: 0, unrestrictedSessions: 0, unrestrictedUnder80Percent: 0 };
      const examples: Array<{
        requested: number; selection: string; distribution: string; received: number;
        days: Array<{ name: string; estimatedMinutes: number; exercises: Array<{ name: string; sets: number; repetitions: string; restSeconds: number }> }>;
        warnings: string[];
      }> = [];
      const sixDayResults = {
        muscle_groups: { generated: 0, reduced: 0, blocked: 0, missingEmphasis: 0 },
        push_pull_legs: { generated: 0, reduced: 0, blocked: 0, missingEmphasis: 0 },
      };
      let adjacentDirectRepeats = 0;
      for (const variant of variants) for (const sessionMinutes of [30, 45, 60]) for (const restriction of restrictionScenarios) {
        const { daysPerWeek } = variant;
        const sixDayResult = variant.workoutDistributionSix ? sixDayResults[variant.workoutDistributionSix] : null;
        try {
          const plan = generateInitialPlan({
            ...base, ...variant, experience, sessionMinutes, restrictions: restriction.values,
            trainingPlace: scenario.place, trainingEquipment: scenario.equipment,
          }, catalog, { allowAdaptation: true });
          if (sixDayResult) sixDayResult.generated++;
          if (!plan.days.length || plan.days.length > daysPerWeek) throw new Error(`${scenario.name}: número de sesiones incorrecto.`);
          if (plan.days.length < daysPerWeek) {
            if (!plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("solicitadas")))) {
              throw new Error(`${scenario.name}: falta el aviso de reducción de sesiones.`);
            }
            cases.reduced++;
            byRestriction[restriction.name].reduced++;
            if (sixDayResult) sixDayResult.reduced++;
          }
          const directSets: Record<string, number> = {};
          const directFrequency: Record<string, number> = {};
          const reviewReasons = plan.workoutAdaptations.flatMap((item) => item.kind === "review" ? item.reasons : []);
          let hasShortSession = false;
          let previousGroups = new Set<string>();
          for (const [index, day] of plan.days.entries()) {
            if (!day.exercises.length) throw new Error(`${scenario.name}: sesión vacía.`);
            const estimatedSeconds = estimateStrengthSeconds(day.exercises);
            if (estimatedSeconds > sessionMinutes * 60 * 1.1) throw new Error(`${scenario.name}: duración estimada excede el margen del 10 %.`);
            if (estimatedSeconds > sessionMinutes * 60 &&
                !reviewReasons.some((reason) => reason.includes(`La sesión ${index + 1} se estima en`))) {
              throw new Error(`${scenario.name}: falta el tiempo estimado de la sesión ${index + 1}.`);
            }
            const short = estimatedSeconds < sessionMinutes * 60 * 0.8;
            hasShortSession ||= short;
            durationResults.sessions++;
            durationResults.under80Percent += Number(short);
            if (!restriction.values.length) {
              durationResults.unrestrictedSessions++;
              durationResults.unrestrictedUnder80Percent += Number(short);
            }
            const selection = variant.workoutDistributionFive ?? variant.workoutDistributionSix ?? "predeterminada";
            if (!restriction.values.length && sessionMinutes === 45 && daysPerWeek >= 5 &&
                (plan.days.length < daysPerWeek || hasShortSession) &&
                !examples.some((item) => item.requested === daysPerWeek && item.selection === selection)) {
              examples.push({
                requested: daysPerWeek, selection, distribution: plan.structure, received: plan.days.length,
                days: plan.days.map((day) => ({
                  name: day.name, estimatedMinutes: Math.round(estimateStrengthSeconds(day.exercises) / 60 * 10) / 10,
                  exercises: day.exercises,
                })),
                warnings: plan.workoutAdaptations.flatMap((item) => item.kind === "review" ? item.reasons : []),
              });
            }
            const groupsInDay = new Set<string>();
            let coreStarted = false;
            for (const exercise of day.exercises) {
              const entry = byName.get(exercise.name);
              if (!entry || !isPlanningExerciseCompatible(entry, restriction.values, scenario.equipment, beginner)) throw new Error(`${scenario.name}: ejercicio incompatible ${exercise.name}.`);
              if (exercise.sets > 5) throw new Error(`${scenario.name}: ${exercise.name} tiene más de cinco series.`);
              if (exercise.sets === 5 && (day.exercises.length > 3 ||
                !reviewReasons.some((reason) => reason.includes("cinco o más series")))) {
                throw new Error(`${scenario.name}: quinta serie sin condiciones de escasez o aviso de revisión.`);
              }
              if (exercise.sets < 3) throw new Error(`${scenario.name}: ejercicio con menos de tres series.`);
              const isCore = Boolean(entry.primaryMuscle && normalizeSummaryMuscle(entry.primaryMuscle) === "core");
              if (coreStarted && !isCore) throw new Error(`${scenario.name}: el ejercicio ${exercise.name} aparece después del core.`);
              coreStarted ||= isCore;
              const group = entry.primaryMuscle;
              if (!group) continue;
              directSets[group] = (directSets[group] ?? 0) + exercise.sets;
              groupsInDay.add(group);
            }
            if (index && [...groupsInDay].some((group) => previousGroups.has(group))) adjacentDirectRepeats++;
            previousGroups = groupsInDay;
            for (const group of groupsInDay) directFrequency[group] = (directFrequency[group] ?? 0) + 1;
          }
          if (hasShortSession && !reviewReasons.some((reason) => reason.includes("por debajo del tiempo"))) {
            throw new Error(`${scenario.name}: falta el aviso de sesión corta.`);
          }
          for (const group of measuredGroups) {
            if (!directSets[group]) missingDirect[group] = (missingDirect[group] ?? 0) + 1;
            maximumDirectSets[group] = Math.max(maximumDirectSets[group] ?? 0, directSets[group] ?? 0);
            maximumDirectFrequency[group] = Math.max(maximumDirectFrequency[group] ?? 0, directFrequency[group] ?? 0);
          }
          if (sixDayResult && plan.days.length === 6 && !plan.structure.startsWith("Rutina adaptada")) {
            const indices = variant.workoutDistributionSix === "push_pull_legs" ? [2, 5] : [1, 5];
            const sets = (index: number, group: string) => plan.days[index].exercises.reduce((total, exercise) =>
              total + (byName.get(exercise.name)?.primaryMuscle === group ? exercise.sets : 0), 0);
            if (sets(indices[0], "quadriceps") <= sets(indices[0], "hamstrings") ||
                sets(indices[1], "hamstrings") <= sets(indices[1], "quadriceps")) {
              sixDayResult.missingEmphasis++;
              if (!plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("énfasis previsto")))) {
                throw new Error(`${scenario.name}: falta el aviso de énfasis de piernas.`);
              }
            }
          }
          if (plan.workoutAdaptations.length) {
            cases.adapted++;
            byRestriction[restriction.name].adapted++;
            for (const warning of plan.workoutAdaptations) {
              const details = warning.kind === "coverage" ? warning.missingGroups : warning.kind === "review" ? warning.reasons : warning.unfilled;
              for (const group of details) pending[group] = (pending[group] ?? 0) + 1;
            }
          } else {
            cases.full++;
            byRestriction[restriction.name].full++;
          }
        } catch (caught) {
          if (!(caught instanceof PlanningAvailabilityError)) throw caught;
          cases.blocked++;
          byRestriction[restriction.name].blocked++;
          if (sixDayResult) sixDayResult.blocked++;
        }
      }
      return { experience, eligibleExercises: available.length, primaryGroups: counts, cases, durationResults, examples, sixDayResults, byRestriction, warningGroups: pending, missingDirect, maximumDirectSets, maximumDirectFrequency, adjacentDirectRepeats };
    });
    return { scenario: scenario.name, levels };
  });
  const mapped = new Set(Object.values(mapping.assignments));
  const potential = illustrationCatalog.exercises.filter((exercise) =>
    !mapped.has(exercise.id) && !exercise.isWarmUp && exercise.frames.length >= 2 &&
    exercise.level === "beginner" && exercise.equipment.every((item) => ["dumbbell", "band", "bench", "step"].includes(item)));
  const candidateGroups = ["calves", "hamstrings", "lats", "biceps", "glutes", "pectorals", "quadriceps"].map((group) => {
    const matches = potential.filter((exercise) => exercise.muscles.primary.includes(group));
    return { group, count: matches.length, examples: matches.slice(0, 6).map((exercise) => ({
      id: exercise.id, name: exercise.name, equipment: exercise.equipment, category: exercise.category, movementPattern: exercise.movementPattern,
    })) };
  });
  console.log(JSON.stringify({ exerciseCount: catalog.length, simulatedMigrationExercises: missingFixtures.length, matrixDefinition: `Por nivel: ${variants.length} distribuciones × 3 duraciones × ${restrictionScenarios.length} conjuntos de restricciones sintéticas. La cobertura y las series solo cuentan el músculo principal; los valores máximos no son objetivos clínicos.`, results, libraryIllustrations: illustrationCatalog.exercises.length, mappedIllustrationIds: mapped.size, unreviewedIllustrationCandidates: candidateGroups }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
