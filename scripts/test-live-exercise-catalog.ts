import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import generatedIllustrations from "../data/generated-illustrations/released.json";
import { generateInitialPlan, isPlanningExerciseCompatible, parsePlanningProfile } from "../src/features/planning/engine";
import { mainMovement } from "../src/features/planning/movement-patterns";
import { twoDayCandidateTier } from "../src/features/planning/two-day-candidates";
import { estimateStrengthSeconds, fullBodyCandidateTier } from "../src/features/planning/workout-planner";
import { buildPlanningExerciseCatalog } from "../src/lib/exercise-catalog";
import { equipmentOptions, gymEquipmentPreset, specificMachineOptions, type ExerciseEquipment } from "../src/lib/exercise-equipment";
import { getManualIllustrationCatalog } from "../src/lib/manual-illustration-catalog";
import { automaticFullBodySessions, workoutReplacementSessions, workoutTemplates } from "../src/lib/workout-templates";
import { createAdminClient } from "../src/lib/supabase/admin";
import { homeExerciseFixtures } from "./home-exercise-fixtures";
import { moreHomeExerciseFixtures } from "./more-home-exercise-fixtures";
import { homeEquipmentExerciseFixtures } from "./home-equipment-exercise-fixtures";

async function main() {
  loadEnvConfig(process.cwd());
  const { data, error, count } = await createAdminClient().from("exercises")
    .select("id, name, description, primary_muscle, muscle_groups, difficulty, equipment_required, restrictions, media_source, is_momentum_approved", { count: "exact" })
    .order("name");
  if (error) throw error;
  assert.ok(data && count === data.length, "El catálogo de la base debe estar completo");
  const cards = getManualIllustrationCatalog(data).catalog;
  const expectedPending = new Set<string>([...homeExerciseFixtures, ...moreHomeExerciseFixtures].map((fixture) => fixture.name));
  const pending = cards.filter((exercise) => exercise.available === false);
  for (const card of pending) assert.ok(expectedPending.has(card.name), `Registro inesperadamente pendiente: ${card.name}`);
  if (pending.length) console.log(`${pending.length} fichas de los lotes de casa todavía no están activas en esta base.`);
  const manual = cards.filter((exercise) => exercise.available !== false);
  const namesById = new Map(data.map((row) => [row.id, row.name]));
  const automatic = buildPlanningExerciseCatalog(data);
  const primaryGroup = (name: string) => automatic.find((exercise) => exercise.name === name)?.primaryMuscle;
  const assertSessionOrder = (days: ReturnType<typeof generateInitialPlan>["days"]) => {
    for (const day of days) {
      const firstCore = day.exercises.findIndex((item) => primaryGroup(item.name) === "core");
      if (firstCore >= 0) assert.ok(day.exercises.slice(firstCore).every((item) => primaryGroup(item.name) === "core"), day.name);
      const firstAccessory = day.exercises.findIndex((item) =>
        ["biceps", "triceps", "calves"].includes(primaryGroup(item.name) ?? "") && !mainMovement(item.name));
      if (firstAccessory >= 0) assert.ok(day.exercises.slice(firstAccessory + 1).every((item) => !mainMovement(item.name)), day.name);
    }
  };
  const manualNames = manual.map((exercise) => {
    const name = namesById.get(exercise.id);
    assert.ok(name, `Falta el registro de ${exercise.name}`);
    return name;
  }).sort();
  assert.ok(manualNames.length >= 148, "El catálogo debe conservar las 148 fichas revisadas");
  assert.deepEqual(automatic.map((exercise) => exercise.name).sort(), manualNames, "Las fichas manuales y automáticas deben coincidir");
  assert.ok(automatic.every((exercise) => !exercise.equipment.includes("machine")), "Cada máquina del catálogo debe estar identificada");
  for (const option of specificMachineOptions) {
    assert.ok(automatic.some((exercise) => exercise.equipment.includes(option.value)), `Máquina sin ejercicios: ${option.label}`);
  }
  for (const card of manual) {
    const name = namesById.get(card.id);
    const generated = automatic.find((exercise) => exercise.name === name);
    assert.ok(generated, card.name);
    assert.deepEqual(card.equipment, generated.equipment, `Material inconsistente: ${card.name}`);
    assert.equal(card.primaryMuscle, generated.primaryMuscle, `Músculo principal inconsistente: ${card.name}`);
  }
  for (const fixture of [...homeExerciseFixtures, ...moreHomeExerciseFixtures]) {
    const row: (typeof data)[number] | undefined = data.find((exercise) => exercise.name === fixture.name);
    if (!row) continue;
    const card = manual.find((exercise) => exercise.id === row.id);
    const generated = automatic.find((exercise) => exercise.name === fixture.name);
    assert.ok(card?.image && card.imageEnd && generated?.hasTrustedMedia, `Ficha o imágenes no disponibles: ${fixture.name}`);
    assert.equal(row.description, fixture.description, fixture.name);
    assert.equal(row.difficulty, fixture.difficulty, fixture.name);
    assert.equal(row.primary_muscle, fixture.primary_muscle, fixture.name);
    assert.deepEqual(row.muscle_groups, fixture.muscle_groups, fixture.name);
    assert.deepEqual(row.equipment_required, fixture.equipment_required, fixture.name);
    assert.deepEqual(row.restrictions, fixture.restrictions, fixture.name);
  }
  for (const fixture of homeEquipmentExerciseFixtures) {
    const row: (typeof data)[number] | undefined = data.find((exercise) => exercise.name === fixture.name);
    if (!row) continue;
    assert.equal(row.description, fixture.description, fixture.name);
    assert.equal(row.difficulty, fixture.difficulty, fixture.name);
    assert.equal(row.primary_muscle, fixture.primary_muscle, fixture.name);
    assert.deepEqual(row.muscle_groups, fixture.muscle_groups, fixture.name);
    assert.deepEqual(row.equipment_required, fixture.equipment_required, fixture.name);
    assert.deepEqual(row.restrictions, fixture.restrictions, fixture.name);
  }
  const missingDomestic = homeEquipmentExerciseFixtures.filter((fixture) => !data.some((row) => row.name === fixture.name));
  const expandedData = [...data, ...missingDomestic];
  const expandedManual = getManualIllustrationCatalog(expandedData).catalog;
  const expandedAutomatic = buildPlanningExerciseCatalog(expandedData);
  for (const [name, illustration] of Object.entries(generatedIllustrations)) {
    if (homeEquipmentExerciseFixtures.some((fixture) => fixture.name === name) && !data.some((row) => row.name === name)) {
      const card = expandedManual.find((exercise) => exercise.name === name);
      const generated = expandedAutomatic.find((exercise) => exercise.name === name);
      assert.ok(card?.image && card.imageEnd && generated?.hasTrustedMedia, `Faltan fotogramas para ${name}`);
      for (const frame of ["start", "end"]) {
        assert.ok(readFileSync(join("public", "exercises", "generated-illustrations", illustration.id, `${frame}.webp`)).length > 0,
          `Falta el fotograma ${frame} para ${name}`);
      }
      continue;
    }
    if (name === "Remo a una mano con mancuerna y apoyo en el muslo" && !data.some((row) => row.name === name)) {
      const { id } = generatedIllustrations[name];
      for (const frame of ["start", "end"]) {
        assert.ok(readFileSync(join("public", "exercises", "generated-illustrations", id, `${frame}.webp`)).length > 0,
          `Falta el fotograma ${frame} para ${name}`);
      }
      continue;
    }
    if (name === "Press banca con mancuernas" && data.some((row) => row.name === name && !row.is_momentum_approved)) {
      const simulated: typeof data = data.map((row) => row.name === name ? { ...row, is_momentum_approved: true } : row);
      const card = getManualIllustrationCatalog(simulated).catalog.find((exercise) => exercise.name === name);
      const generated: ReturnType<typeof buildPlanningExerciseCatalog>[number] | undefined = buildPlanningExerciseCatalog(simulated).find((exercise) => exercise.name === name);
      assert.ok(card?.image && card.imageEnd && generated?.hasTrustedMedia, `Faltan fotogramas para ${name}`);
      assert.deepEqual(generated.equipment, ["dumbbell", "bench"]);
      continue;
    }
    const card = manual.find((exercise) => exercise.name === name);
    const generated = automatic.find((exercise) => exercise.name === name);
    assert.ok(card?.image && card.imageEnd, `Faltan fotogramas para ${name}`);
    assert.ok(generated?.hasTrustedMedia, `La rutina automática no reconoce las imágenes de ${name}`);
  }
  assert.equal(automatic.find((exercise) => exercise.name === "Prensa de piernas")?.primaryMuscle, "quadriceps");
  assert.deepEqual(automatic.find((exercise) => exercise.name === "Prensa de piernas")?.equipment, ["leg_press_machine"]);
  const migration = readFileSync(join("supabase", "migrations", "0049_approve_manual_exercises.sql"), "utf8");
  const approvalBlock = migration.match(/where name in \(([\s\S]*?)\) and is_momentum_approved = false;/)?.[1];
  assert.ok(approvalBlock, "Falta la lista de aprobación de la migración");
  const approvalNames = [...approvalBlock.matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.equal(approvalNames.length, 41);
  assert.equal(new Set(approvalNames).size, approvalNames.length);
  for (const name of approvalNames) assert.ok(manualNames.includes(name), `La migración incluye una ficha ajena: ${name}`);
  for (const card of manual) {
    const row = data.find((exercise) => exercise.id === card.id);
    if (row && !row.is_momentum_approved) {
      if (row.name === "Press inclinado con mancuernas") {
        const approval = readFileSync(join("supabase", "migrations", "0064_approve_incline_dumbbell_press.sql"), "utf8");
        assert.match(approval, /where name = 'Press inclinado con mancuernas'/);
      } else {
        assert.ok(approvalNames.includes(row.name), `Falta aprobar ${card.name}`);
      }
    }
  }

  const allEquipment = equipmentOptions.filter((option) => option.value !== "machine" && option.value !== "barbell").map((option) => option.value);
  const machineValues = new Set<string>(specificMachineOptions.map((option) => option.value));
  const legacyEquipment = equipmentOptions.filter((option) => !machineValues.has(option.value) && option.value !== "straight_bar" && option.value !== "ez_bar").map((option) => option.value);
  const scenarios: Array<{ place: string; equipment: ExerciseEquipment[] }> = [
    { place: "Casa", equipment: ["dumbbell", "bench", "pull_up_bar"] },
    { place: "Gimnasio", equipment: ["dumbbell", "bench", "pull_up_bar", "leg_press_machine"] },
    { place: "Mixto", equipment: ["dumbbell", "bench", "pull_up_bar"] },
    { place: "Gimnasio", equipment: allEquipment },
    { place: "Gimnasio", equipment: legacyEquipment },
  ];
  const base = {
    sex: "male" as const, age: 30, heightCm: 178, weightKg: 80, goal: "Ganar masa muscular",
    experience: "Entre 1 y 3 años", daysPerWeek: 3, sessionMinutes: 60, mealCount: 4, restrictions: [],
  };
  const gymProfile = parsePlanningProfile({
    sex: "male", age: 30, height_cm: 178, current_weight_kg: 80, primary_goal: "Ganar masa muscular",
    experience: "Entre 1 y 3 años", days_per_week: 3, session_duration_minutes: 60, meal_count: 4,
    training_place: "Gimnasio", training_equipment: null,
  });
  assert.deepEqual(gymProfile.trainingEquipment, gymEquipmentPreset());
  const gymPlan = generateInitialPlan(gymProfile, automatic);
  for (const day of gymPlan.days) for (const exercise of day.exercises) {
    const row = automatic.find((candidate) => candidate.name === exercise.name);
    assert.ok(row && isPlanningExerciseCompatible(row, [], gymEquipmentPreset(), false), exercise.name);
  }
  for (const { place, equipment } of scenarios) {
    const plan = generateInitialPlan({ ...base, trainingPlace: place, trainingEquipment: equipment }, automatic, { allowAdaptation: true });
    assert.equal(plan.days.length, 3);
    assertSessionOrder(plan.days);
    for (const day of plan.days) {
      assert.ok(day.exercises.length > 0 && day.exercises.length <= 8);
      for (const exercise of day.exercises) {
        const row = automatic.find((candidate) => candidate.name === exercise.name);
        assert.ok(row && isPlanningExerciseCompatible(row, [], equipment, false), exercise.name);
      }
    }
  }
  const homeEquipment: ExerciseEquipment[] = ["dumbbell", "ez_bar", "bench", "incline_bench", "pull_up_bar"];
  for (const { place, equipment } of [{ place: "Casa", equipment: homeEquipment }, { place: "Gimnasio", equipment: gymEquipmentPreset() }] as const) {
    for (const experience of ["Nunca he entrenado", "Entre 1 y 3 años"]) {
      for (const daysPerWeek of [2, 3, 4, 5, 6]) {
        const plan = generateInitialPlan({ ...base, experience, daysPerWeek, trainingPlace: place, trainingEquipment: equipment }, automatic, { allowAdaptation: true });
        assertSessionOrder(plan.days);
        const level = experience === "Nunca he entrenado" ? "beginner" : "intermediate";
        const template = workoutTemplates.find((item) => item.place === place && item.level === level && item.days.length === daysPerWeek)!;
        const autoDays = daysPerWeek === 2 || daysPerWeek === 3 ? automaticFullBodySessions(place, level, daysPerWeek) : template.days;
        const allowed = new Set([...autoDays, ...workoutReplacementSessions(place, level)].flatMap((day) =>
          day.exercises.flatMap((item) => [item.name, ...(item.alternatives ?? [])])));
        assert.equal(plan.days.length, daysPerWeek);
        for (const [index, day] of plan.days.entries()) {
          assert.ok(day.exercises.length > 0 && day.exercises.length <= 8);
          assert.ok(estimateStrengthSeconds(day.exercises) <= base.sessionMinutes * 60 * 1.1);
          assert.equal(new Set(day.exercises.map((exercise) => exercise.name)).size, day.exercises.length);
          const warning = plan.workoutAdaptations.filter((item) => "dayIndex" in item).find((item) => item.dayIndex === index + 1);
          if (warning) assert.equal(warning.actualExercises, day.exercises.length);
          const movements = day.exercises.map((exercise) => mainMovement(exercise.name));
          const groups = new Set(day.exercises.map((exercise) => automatic.find((candidate) => candidate.name === exercise.name)?.primaryMuscle));
          const required = [
            groups.has("quadriceps") && "knee", groups.has("pectorals") && "push", groups.has("lats") && "pull",
            (groups.has("glutes") || groups.has("hamstrings")) && "hip",
          ].filter(Boolean);
          const reorganized = plan.structure.startsWith("Rutina adaptada");
          if (reorganized) assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review"));
          if (!warning && !reorganized) for (const movement of required) assert.ok(movements.includes(movement as ReturnType<typeof mainMovement>), `${day.name}: ${movement}`);
          for (const exercise of day.exercises) {
            const row = automatic.find((candidate) => candidate.name === exercise.name);
            assert.ok(row && (allowed.has(exercise.name) || [0, 1, 2, 3, 4, 5, 6].some((slot) =>
              [0, 1].some((day) => twoDayCandidateTier(row, slot, day) !== null)) ||
              (daysPerWeek <= 3 && [0, 1, 2, 3, 4, 5, 6].some((slot) =>
                Array.from({ length: daysPerWeek }, (_, day) => day).some((day) => fullBodyCandidateTier(row, slot, day, daysPerWeek) !== null))) ||
              (daysPerWeek <= 3 && exercise.name === "Caminata de isquiotibiales desde puente") ||
              ["Abducción de cadera en cuadrupedia", "Elevación lateral de pierna tumbado",
                "Patada de glúteos en cuadrupedia", "Extensión de espalda tipo Superman"].includes(exercise.name)) &&
              isPlanningExerciseCompatible(row, [], equipment, experience === "Nunca he entrenado"), exercise.name);
          }
        }
      }
    }
  }
  const baseline = generateInitialPlan({ ...base, trainingPlace: "Gimnasio", trainingEquipment: allEquipment }, automatic, { allowAdaptation: true });
  const foodChanged = generateInitialPlan({ ...base, age: 50, weightKg: 90, mealCount: 5, trainingPlace: "Gimnasio", trainingEquipment: allEquipment }, automatic, { allowAdaptation: true });
  assert.deepEqual(baseline.days, foodChanged.days, "Los datos de nutrición no deben alterar la rutina");
  const priorityGroups: Record<string, [string, string][]> = {
    pecho: [["pectorals", "pecho"]], piernas: [["quadriceps", "cuádriceps"], ["hamstrings", "isquiotibiales"]],
    biceps: [["biceps", "bíceps"]], triceps: [["triceps", "tríceps"]],
  };
  for (const { place, equipment } of [{ place: "Casa", equipment: homeEquipment }, { place: "Gimnasio", equipment: gymEquipmentPreset() }] as const) {
    for (const priorities of [["pecho"], ["piernas"], ["pecho", "piernas"], ["biceps", "triceps"]]) {
      const plan = generateInitialPlan({ ...base, daysPerWeek: 4, trainingPlace: place, trainingEquipment: equipment, priorities }, automatic, { allowAdaptation: true });
      const groups = new Set(plan.days[3].exercises.map((item) => automatic.find((exercise) => exercise.name === item.name)?.primaryMuscle));
      const missing = priorities.flatMap((priority) => priorityGroups[priority]).filter(([group]) => !groups.has(group));
      const reasons = plan.workoutAdaptations.flatMap((item) => item.kind === "review" ? item.reasons : []);
      for (const [, label] of missing) assert.ok(reasons.some((reason) => reason.includes("No se ha podido incluir trabajo directo de") && reason.includes(label)), `${place}: falta aviso de ${label}`);
    }
  }
  const pressRows = data.filter((row) => row.name === "Press banca con mancuernas");
  assert.equal(pressRows.length, 1, "La aprobación debe afectar a un único registro");
  const approvedPressCatalog = buildPlanningExerciseCatalog(data.map((row) =>
    row.name === "Press banca con mancuernas" ? { ...row, is_momentum_approved: true } : row));
  const inclinePress = automatic.find((exercise) => exercise.name === "Press inclinado con mancuernas");
  assert.ok(inclinePress?.hasTrustedMedia);
  assert.deepEqual(inclinePress.equipment, ["dumbbell", "incline_bench"]);
  const inclinePressCard = manual.find((exercise) => exercise.name === inclinePress.name);
  assert.ok(inclinePressCard?.image && inclinePressCard.imageEnd);
  const homeWithBench: ExerciseEquipment[] = ["dumbbell", "bench", "resistance_band", "backpack", "step"];
  const inclineRows = generateInitialPlan({
    ...base, daysPerWeek: 2, trainingPlace: "Casa", trainingEquipment: ["dumbbell", "incline_bench"],
  }, approvedPressCatalog, { allowAdaptation: true });
  assert.deepEqual(inclineRows.days.map((day) => day.exercises.find((exercise) =>
    ["Remo con mancuerna", "Remo con mancuernas en banco inclinado"].includes(exercise.name))?.name),
  ["Remo con mancuerna", "Remo con mancuernas en banco inclinado"]);
  assert.deepEqual(inclineRows.days.map((day) => day.exercises.find((exercise) =>
    ["Press banca con mancuernas", "Press inclinado con mancuernas"].includes(exercise.name))?.name),
  ["Press banca con mancuernas", "Press inclinado con mancuernas"]);
  for (const { place, equipment } of [{ place: "Casa", equipment: homeWithBench }, { place: "Gimnasio", equipment: gymEquipmentPreset() }] as const) {
    for (const daysPerWeek of [2, 3]) {
      const profile = { ...base, daysPerWeek, trainingPlace: place, trainingEquipment: equipment };
      const plan = generateInitialPlan(profile, approvedPressCatalog, { allowAdaptation: true });
      const names = plan.days.flatMap((day) => day.exercises.map((exercise) => exercise.name));
      if (place === "Casa" && daysPerWeek === 3) {
        assert.equal(names.filter((name) => name === "Press banca con mancuernas").length, 3);
        assert.ok(!names.includes("Flexiones de pecho"));
      } else if (place === "Casa" && daysPerWeek === 2) {
        assert.equal(names.filter((name) => name === "Press banca con mancuernas").length, 2);
        assert.ok(!names.includes("Flexiones de pecho"));
        assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("Se repiten") && reason.includes("Press banca con mancuernas"))));
      } else {
        assert.equal(new Set(names).size, names.length, `${place}, ${daysPerWeek} días: hay alternativas para no repetir`);
      }
      assert.ok(plan.days.every((day) => day.exercises.some((exercise) =>
        approvedPressCatalog.find((entry) => entry.name === exercise.name)?.primaryMuscle === "deltoids")));
      const priorityPlan = generateInitialPlan({ ...profile, priorities: ["pecho", "hombros"] }, approvedPressCatalog, { allowAdaptation: true });
      for (const group of ["pectorals", "deltoids"]) {
        const sets = (days: typeof plan.days) => days.flatMap((day) => day.exercises)
          .filter((item) => approvedPressCatalog.find((entry) => entry.name === item.name)?.primaryMuscle === group)
          .reduce((sum, item) => sum + item.sets, 0);
        assert.ok(sets(priorityPlan.days) >= sets(plan.days), `${place}: la prioridad no debe reducir el trabajo directo de ${group}`);
      }
    }
  }
  for (const daysPerWeek of [2, 3, 4, 5, 6]) {
    const plan = generateInitialPlan({ ...base, daysPerWeek, trainingPlace: "Casa", trainingEquipment: homeWithBench }, approvedPressCatalog, { allowAdaptation: true });
    const presses = plan.days.flatMap((day) => day.exercises).filter((item) => item.name === "Press banca con mancuernas");
    if (plan.structure.startsWith("Rutina adaptada")) {
      assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review"));
    } else if (daysPerWeek === 3) assert.ok(presses.length >= 1);
    else assert.equal(presses.length, ({ 2: 2, 4: 1, 5: 1, 6: 2 } as Record<number, number>)[daysPerWeek], `${daysPerWeek} días`);
  }
  const noBench = generateInitialPlan({ ...base, daysPerWeek: 2, trainingPlace: "Casa", trainingEquipment: ["dumbbell"] }, approvedPressCatalog, { allowAdaptation: true });
  assert.ok(noBench.days.every((day) => day.exercises.every((item) => item.name !== "Press banca con mancuernas")));
  const restrictedPress = generateInitialPlan({ ...base, daysPerWeek: 2, trainingPlace: "Casa", trainingEquipment: homeWithBench, restrictions: ["shoulder_injury"] }, approvedPressCatalog, { allowAdaptation: true });
  assertSessionOrder(restrictedPress.days);
  assert.ok(restrictedPress.days.every((day) => day.exercises.every((item) =>
    approvedPressCatalog.find((entry) => entry.name === item.name)?.primaryMuscle !== "deltoids")));
  assert.ok(restrictedPress.workoutAdaptations.some((item) => item.kind === "review" &&
    item.reasons.some((reason) => reason.includes("pueden implicar el hombro"))));
  console.log(`Catálogo real: ${automatic.length} fichas coincidentes; patrones, escenarios y material compatibles.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
