import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { generateInitialPlan, isPlanningExerciseCompatible } from "../src/features/planning/engine";
import { mainMovement } from "../src/features/planning/movement-patterns";
import { twoDayCandidateTier } from "../src/features/planning/two-day-candidates";
import { estimateStrengthSeconds } from "../src/features/planning/strength-estimate";
import { buildPlanningExerciseCatalog } from "../src/lib/exercise-catalog";
import { workoutReplacementSessions } from "../src/lib/workout-templates";
import { getManualIllustrationCatalog } from "../src/lib/manual-illustration-catalog";
import { homeEquipmentExerciseFixtures } from "./home-equipment-exercise-fixtures";
import { homeExerciseFixtures } from "./home-exercise-fixtures";
import { moreHomeExerciseFixtures } from "./more-home-exercise-fixtures";
import homeBatchNames from "../data/illustration-library/home-preview-batch.json";
import moreHomeBatchNames from "../data/illustration-library/home-preview-batch-2.json";

const batches = [
  { names: homeBatchNames, fixtures: homeExerciseFixtures, migration: "0051_add_home_illustration_exercises.sql" },
  { names: moreHomeBatchNames, fixtures: moreHomeExerciseFixtures, migration: "0052_add_more_home_illustration_exercises.sql" },
];
for (const batch of batches) {
  const migration = readFileSync(join("supabase", "migrations", batch.migration), "utf8");
  const manual = getManualIllustrationCatalog(batch.fixtures).catalog.filter((exercise) => !exercise.id.startsWith("pending:"));
  const automatic = buildPlanningExerciseCatalog(batch.fixtures);
  assert.deepEqual([...batch.names].sort(), batch.fixtures.map((fixture) => fixture.name).sort());
  assert.equal(manual.length, batch.fixtures.length);
  assert.equal(automatic.length, batch.fixtures.length);
  for (const fixture of batch.fixtures) {
    const values = [fixture.name, fixture.description, "strength", fixture.difficulty,
      JSON.stringify(fixture.equipment_required), JSON.stringify(fixture.restrictions), "[]",
      JSON.stringify(fixture.muscle_groups), fixture.primary_muscle];
    assert.ok(migration.includes(`(${values.map((value) => `'${value}'`).join(", ")}, true, 'atempo-illustration-pending'`), fixture.name);
    const card = manual.find((exercise) => exercise.name === fixture.name);
    const generated = automatic.find((exercise) => exercise.name === fixture.name);
    assert.ok(card?.image && card.imageEnd && generated, fixture.name);
    assert.equal(card.difficulty, fixture.difficulty);
    assert.deepEqual(card.equipment, generated.equipment);
    assert.deepEqual(generated.equipment, fixture.equipment_required);
    assert.deepEqual(generated.restrictions, fixture.restrictions);
    assert.equal(generated.primaryMuscle, fixture.primary_muscle);
    assert.equal(isPlanningExerciseCompatible(generated, [], generated.equipment, false), true, fixture.name);
    assert.equal(isPlanningExerciseCompatible(generated, [], generated.equipment, true), fixture.difficulty === "beginner", fixture.name);
    for (const restriction of fixture.restrictions) {
      assert.equal(isPlanningExerciseCompatible(generated, [restriction], generated.equipment, false), false, fixture.name);
    }
    if (generated.equipment.length) {
      assert.equal(isPlanningExerciseCompatible(generated, [], [], false), false, fixture.name);
    }
    for (const media of [card.image, card.imageEnd]) {
      assert.ok(existsSync(join("public", media)), `${fixture.name}: ${media}`);
    }
  }
  console.log(`${batch.fixtures.length} fichas simuladas de ${batch.migration}: equipo, restricciones e imágenes coherentes.`);
}

const domesticManual = getManualIllustrationCatalog(homeEquipmentExerciseFixtures).catalog;
const domesticAutomatic = buildPlanningExerciseCatalog(homeEquipmentExerciseFixtures);
for (const fixture of homeEquipmentExerciseFixtures) {
  const card = domesticManual.find((exercise) => exercise.name === fixture.name);
  const exercise = domesticAutomatic.find((item) => item.name === fixture.name);
  assert.ok(card && exercise, fixture.name);
  assert.deepEqual(card.equipment, fixture.equipment_required, fixture.name);
  assert.deepEqual(exercise.equipment, fixture.equipment_required, fixture.name);
  assert.equal(exercise.primaryMuscle, fixture.primary_muscle, fixture.name);
  assert.equal(isPlanningExerciseCompatible(exercise, [], [], true), fixture.equipment_required.includes("water_containers"), fixture.name);
  assert.equal(isPlanningExerciseCompatible(exercise, [], exercise.equipment, true), true, fixture.name);
  for (const restriction of fixture.restrictions) {
    assert.equal(isPlanningExerciseCompatible(exercise, [restriction], exercise.equipment, true), false, `${fixture.name}: ${restriction}`);
  }
  if (fixture.name === "Elevación lateral a un brazo con recipiente de agua") {
    assert.equal(card.image, null, "La ilustración lateral requiere una revisión antes de publicarse.");
  } else {
    assert.ok(card.image && card.imageEnd && exercise.hasTrustedMedia, fixture.name);
    for (const media of [card.image, card.imageEnd]) assert.ok(existsSync(join("public", media)), `${fixture.name}: ${media}`);
  }
}

for (const [name, movement, slot, day] of [
  ["Press de pecho en el suelo a un brazo con botella de agua", "push", 2, 0],
  ["Press de hombros a un brazo con botella de agua", null, 4, 0],
  ["Extensión de tríceps con botella de agua", null, 5, 1],
  ["Zancada atrás con mochila", "knee", 0, 0],
  ["Puente de glúteos con mochila", "hip", 1, 0],
] as const) {
  const exercise = domesticAutomatic.find((item) => item.name === name);
  assert.ok(exercise, name);
  assert.equal(mainMovement(name), movement, name);
  assert.notEqual(twoDayCandidateTier(exercise, slot, day), null, name);
}
const replacementNames = new Set(workoutReplacementSessions("Casa", "beginner")
  .flatMap((day) => day.exercises.flatMap((exercise) => [exercise.name, ...(exercise.alternatives ?? [])])));
for (const exercise of domesticAutomatic) assert.ok(replacementNames.has(exercise.name), exercise.name);
assert.equal(estimateStrengthSeconds([{ name: "Zancada atrás con mochila", sets: 3, restSeconds: 60 }]),
  5 * 60 + 45 + 3 * 90 + 2 * 60);

const catalog = buildPlanningExerciseCatalog([...homeExerciseFixtures, ...moreHomeExerciseFixtures, ...homeEquipmentExerciseFixtures]);
const base = {
  sex: "male" as const, age: 30, heightCm: 178, weightKg: 80, goal: "Ganar masa muscular",
  experience: "Entre 1 y 3 años", sessionMinutes: 45, mealCount: 4, restrictions: [], trainingPlace: "Casa",
};
for (const equipment of [["water_containers"], ["backpack"], ["backpack", "water_containers"]] as const) {
  let domesticSelected = false;
  for (const daysPerWeek of [2, 3, 5, 6]) {
    const plan = generateInitialPlan({ ...base, daysPerWeek, trainingEquipment: [...equipment] }, catalog, { allowAdaptation: true });
    for (const day of plan.days) for (const item of day.exercises) {
      const exercise = catalog.find((entry) => entry.name === item.name);
      assert.ok(exercise && isPlanningExerciseCompatible(exercise, [], [...equipment], false), item.name);
      domesticSelected ||= homeEquipmentExerciseFixtures.some((fixture) => fixture.name === item.name);
    }
  }
  assert.ok(domesticSelected, `El generador no ha usado las fichas para ${equipment.join(", ")}.`);
}
console.log(`${homeEquipmentExerciseFixtures.length} fichas domésticas simuladas: material, filtros, selección y fotogramas comprobados.`);
