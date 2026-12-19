import assert from "node:assert/strict";

import { generateInitialPlan, isPlanningExerciseCompatible, parsePlanningProfile, PlanningAvailabilityError } from "../src/features/planning/engine";
import type { PlanningProfile } from "../src/features/planning/engine";
import { displayPrescription, isTimedPrescription, mainMovement } from "../src/features/planning/movement-patterns";
import { canApplyWorkoutAdaptationAutomatically, estimateStrengthSeconds, fullBodyCandidateTier } from "../src/features/planning/workout-planner";
import { twoDayVarietyKey } from "../src/features/planning/two-day-candidates";
import type { PlanningCatalogExercise } from "../src/lib/exercise-catalog";
import { gymEquipmentPreset, type ExerciseEquipment } from "../src/lib/exercise-equipment";
import { automaticFullBodySessions, workoutReplacementSessions, workoutTemplates } from "../src/lib/workout-templates";
import { continuityOptions, experienceChoiceFor, experienceChoiceFromAnswer, experienceChoices, sameTrainingExperienceGroup, trainingExperienceGroup, trainingProfileForReadinessChoice, trainingReadinessChoiceFor } from "../src/lib/training-experience";
import { priorityLabelsFromTags, priorityTagsFromLabels, togglePrioritySelection } from "../src/lib/priorities";

function exercise(name: string, primaryMuscle: string, equipment: ExerciseEquipment[] = [], restrictions: string[] = []): PlanningCatalogExercise {
  return { name, primaryMuscle, muscleGroups: [primaryMuscle], equipment, restrictions, difficulty: "beginner", hasTrustedMedia: true };
}
const catalog = [
  exercise("Sentadilla con peso corporal", "quadriceps", [], ["knee_injury"]),
  exercise("Prensa de piernas", "quadriceps", ["machine"], ["knee_injury"]),
  exercise("Sentadilla con banda elástica", "quadriceps", ["resistance_band"], ["knee_injury"]),
  exercise("Zancada atrás sin carga", "quadriceps", [], ["knee_injury"]),
  exercise("Puente de glúteos con peso corporal", "glutes"),
  exercise("Puente de glúteos a una pierna", "glutes"),
  exercise("Peso muerto rumano con pesa rusa", "hamstrings", ["kettlebell"], ["back_injury"]),
  exercise("Peso muerto rumano", "hamstrings", ["barbell"], ["back_injury"]),
  exercise("Curl femoral tumbado en máquina", "hamstrings", ["machine"], ["knee_injury"]),
  exercise("Flexiones en pared", "pectorals", [], ["shoulder_injury"]),
  exercise("Press banca en máquina", "pectorals", ["machine"], ["shoulder_injury"]),
  exercise("Press de pecho en polea", "pectorals", ["cable_machine"], ["shoulder_injury"]),
  exercise("Remo inclinado con mochila", "lats", ["backpack"], ["back_injury"]),
  exercise("Remo sentado con banda elástica", "lats", ["resistance_band"], ["back_injury"]),
  exercise("Remo sentado en polea", "lats", ["cable_machine"], ["back_injury"]),
  exercise("Remo con mancuernas en banco inclinado", "lats", ["dumbbell", "incline_bench"], ["back_injury"]),
  exercise("Jalon al pecho", "lats", ["cable_machine"]),
  exercise("Curl de bíceps con banda elástica", "biceps", ["resistance_band"]),
  exercise("Curl de bíceps con mancuernas", "biceps", ["dumbbell"]),
  exercise("Extensión de tríceps en polea", "triceps", ["cable_machine"]),
  exercise("Patada de tríceps con mancuerna", "triceps", ["dumbbell"]),
  exercise("Press de hombros con mancuernas", "deltoids", ["dumbbell"]),
  exercise("Elevaciones laterales con mancuernas", "deltoids", ["dumbbell"]),
  exercise("Elevación de gemelos en escalón", "calves", ["step"]),
  exercise("Plancha abdominal", "core"),
  exercise("Crunch en máquina", "core", ["machine"]),
  exercise("Ejercicio ajeno a las plantillas", "quadriceps"),
];
const base = {
  sex: "male" as const, age: 30, heightCm: 178, weightKg: 80, goal: "Ganar masa muscular",
  experience: "Nunca he entrenado", daysPerWeek: 3, sessionMinutes: 45, mealCount: 4, restrictions: [],
};
const home: ExerciseEquipment[] = ["resistance_band", "backpack", "dumbbell", "step", "kettlebell"];
const gym = gymEquipmentPreset();
const byName = new Map(catalog.map((item) => [item.name, item]));

assert.equal(experienceChoices.length, 3);
assert.ok(experienceChoices.every((choice) => choice.description.length > 0));
assert.equal(trainingExperienceGroup("Menos de 1 año"), "beginner");
assert.equal(trainingExperienceGroup("Más de 5 años"), "experienced");
assert.equal(experienceChoiceFor("Menos de 1 año")?.value, experienceChoices[0].value);
assert.equal(sameTrainingExperienceGroup("Nunca he entrenado", "Menos de 1 año"), true);
assert.equal(sameTrainingExperienceGroup("Entre 3 y 5 años", "Más de 5 años"), true);
assert.equal(sameTrainingExperienceGroup("Entre 1 y 3 años", "Entre 3 y 5 años"), false);
assert.equal(trainingReadinessChoiceFor("Entre 1 y 3 años", continuityOptions[1])?.value, experienceChoices[0].value);
assert.equal(trainingReadinessChoiceFor("Entre 3 y 5 años", continuityOptions[0])?.value, experienceChoices[2].value);
assert.deepEqual(trainingProfileForReadinessChoice(experienceChoices[0].value, "Más de 5 años"), {
  experience: "Más de 5 años",
  trainingContinuity: continuityOptions[1],
});
assert.equal(experienceChoiceFromAnswer(experienceChoices[1].value)?.group, "intermediate");

function assertInjuryAdaptation(profile: PlanningProfile & { restrictions: string[]; trainingEquipment: ExerciseEquipment[] }, plan: ReturnType<typeof generateInitialPlan>) {
  assert.ok(plan.days.length > 0 && plan.days.length <= profile.daysPerWeek);
  assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("profesional sanitario"))));
  for (const day of plan.days) {
    assert.ok(day.exercises.length);
    const used = new Set<string>();
    for (const item of day.exercises) {
      const entry = byName.get(item.name);
      assert.ok(entry && isPlanningExerciseCompatible(entry, profile.restrictions, profile.trainingEquipment, true), item.name);
      assert.ok(item.sets >= 3 && item.sets <= 5);
      if (item.sets === 5) {
        assert.ok(day.exercises.length <= 3);
        assert.ok(plan.workoutAdaptations.some((adaptation) => adaptation.kind === "review" &&
          adaptation.reasons.some((reason) => reason.includes("cinco o más series"))));
        assert.equal(canApplyWorkoutAdaptationAutomatically(profile, catalog, plan), false);
      }
      const key = twoDayVarietyKey(item.name);
      assert.ok(!used.has(key), `No debe repetirse ${item.name} en la misma sesión`);
      used.add(key);
    }
  }
}

const splitProfile = { ...base, trainingPlace: "Gimnasio", trainingEquipment: gym, workoutDistribution: "torso_leg_torso" as const };
const split = generateInitialPlan(splitProfile, catalog, { allowAdaptation: true });
assert.equal(split.structure, "Torso · Pierna · Torso");
assert.deepEqual(split.days.map((day) => day.name), ["Torso A", "Piernas", "Torso B"]);
assert.ok(split.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
const beginnerFilled = split.days.find((day) => day.exercises.some((item) => item.sets === 4));
assert.ok(beginnerFilled, "Un principiante también puede hacer cuatro series si acercan la sesión al tiempo elegido.");
assert.ok(Math.abs(estimateStrengthSeconds(beginnerFilled.exercises) - 45 * 60) <
  Math.abs(estimateStrengthSeconds(beginnerFilled.exercises.map((item) => ({ ...item, sets: 3 }))) - 45 * 60));
for (const day of [split.days[0], split.days[2]]) {
  const groups = day.exercises.map((item) => byName.get(item.name)?.primaryMuscle);
  assert.ok(groups.includes("pectorals") && groups.includes("lats") && groups.includes("deltoids"));
  assert.ok(!groups.includes("quadriceps") && !groups.includes("hamstrings"));
}
assert.ok(split.days[1].exercises.some((item) => byName.get(item.name)?.primaryMuscle === "quadriceps"));
assert.ok(split.days[1].exercises.some((item) => ["hamstrings", "glutes"].includes(byName.get(item.name)?.primaryMuscle ?? "")));
const splitWithoutEquipment = generateInitialPlan({ ...splitProfile, trainingPlace: "Casa", trainingEquipment: [] }, catalog, { allowAdaptation: true });
assert.ok(splitWithoutEquipment.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
assert.ok(splitWithoutEquipment.days.every((day) => day.exercises.every((item) =>
  isPlanningExerciseCompatible(byName.get(item.name)!, [], [], true))));
const shoulderSplitProfile = { ...splitProfile, restrictions: ["shoulder_injury"] };
const shoulderSplit = generateInitialPlan(shoulderSplitProfile, catalog, { allowAdaptation: true });
assertInjuryAdaptation(shoulderSplitProfile, shoulderSplit);
assert.ok(shoulderSplit.days.flatMap((day) => day.exercises).some((item) => byName.get(item.name)?.primaryMuscle === "biceps"));
assert.ok(shoulderSplit.days.every((day) => day.exercises.every((item) => item.sets >= 3 && item.sets <= 4)));
const variedInjuryCatalog = [
  ...catalog,
  exercise("Sentadilla", "quadriceps"), exercise("Zancada con pesa rusa al pecho", "quadriceps"),
  exercise("Curl femoral sentado en máquina", "hamstrings"), exercise("Bisagra de cadera con mancuernas hasta las rodillas", "hamstrings"),
  exercise("Buenos días con barra", "lower_back"), exercise("Extensión de espalda tipo Superman", "lower_back"),
  exercise("Empuje de cadera con barra", "glutes"), exercise("Puente de glúteos con barra", "glutes"),
  exercise("Elevación de gemelos de pie en máquina", "calves"), exercise("Elevación de gemelos sentado en máquina", "calves"),
  exercise("Jalón al pecho con agarre cerrado", "lats"), exercise("Remo a un brazo con mancuerna", "lats"),
  exercise("Press banca", "pectorals"), exercise("Press banca con mancuernas", "pectorals"),
  exercise("Curl de biceps", "biceps"), exercise("Curl de bíceps alterno con mancuernas", "biceps"),
  exercise("Extensión de tríceps con mancuerna", "triceps"), exercise("Extensión de tríceps en máquina", "triceps"),
  exercise("Crunch en polea", "core"), exercise("Giro de leñador en polea de pie", "core"),
];
const variedInjuryProfile = { ...base, experience: "Entre 1 y 3 años", daysPerWeek: 5, sessionMinutes: 45,
  trainingPlace: "Gimnasio", trainingEquipment: gym, restrictions: ["shoulder_injury"], workoutDistributionFive: "muscle_groups" as const };
const variedInjury = generateInitialPlan(variedInjuryProfile, variedInjuryCatalog, { allowAdaptation: true });
assert.equal(variedInjury.days.length, 5);
assert.match(variedInjury.structure, /^Rutina adaptada/);
assert.ok(variedInjury.days.every((day) => estimateStrengthSeconds(day.exercises) >= 45 * 60 * 0.8 &&
  estimateStrengthSeconds(day.exercises) <= 45 * 60 * 1.1 &&
  day.exercises.every((item) => item.sets >= 3 && item.sets <= 4)));
const variedGroup = (name: string) => variedInjuryCatalog.find((entry) => entry.name === name)?.primaryMuscle;
const mixedInjuryDay = variedInjury.days.find((day) =>
  day.exercises.some((item) => mainMovement(item.name)) &&
  day.exercises.some((item) => ["biceps", "triceps"].includes(variedGroup(item.name) ?? "")) &&
  day.exercises.some((item) => variedGroup(item.name) === "core"));
assert.ok(mixedInjuryDay);
const injuryNames = mixedInjuryDay.exercises.map((item) => item.name);
const firstAccessory = injuryNames.findIndex((name) => ["biceps", "triceps"].includes(variedGroup(name) ?? "") && !mainMovement(name));
assert.ok(firstAccessory >= 0);
assert.ok(injuryNames.every((name, index) => !mainMovement(name) || index < firstAccessory));
const firstCore = injuryNames.findIndex((name) => variedGroup(name) === "core");
assert.ok(injuryNames.slice(firstCore).every((name) => variedGroup(name) === "core"));

const priorityOrder = generateInitialPlan({ ...variedInjuryProfile, daysPerWeek: 2, restrictions: [], priorities: ["pecho"] },
  variedInjuryCatalog, { allowAdaptation: true });
assert.ok(priorityOrder.days.every((day) => {
  const chest = day.exercises.findIndex((item) => variedGroup(item.name) === "pectorals" && mainMovement(item.name) === "push");
  const legs = day.exercises.findIndex((item) => variedGroup(item.name) === "quadriceps" && mainMovement(item.name) === "knee");
  return chest >= 0 && legs >= 0 && chest < legs;
}));
assert.ok(priorityOrder.days.some((day) => {
  const shoulderPress = day.exercises.findIndex((item) => variedGroup(item.name) === "deltoids" && item.name.startsWith("Press"));
  const accessory = day.exercises.findIndex((item) => ["biceps", "triceps"].includes(variedGroup(item.name) ?? ""));
  return shoulderPress >= 0 && accessory >= 0 && shoulderPress < accessory;
}));
const variedInjuryGroups = new Set(variedInjury.days.flatMap((day) =>
  day.exercises.map((item) => variedInjuryCatalog.find((entry) => entry.name === item.name)?.primaryMuscle)));
assert.ok(variedInjuryGroups.has("pectorals") && (variedInjuryGroups.has("quadriceps") || variedInjuryGroups.has("glutes")));
const hinge = (name: string) => /peso muerto|bisagra de cadera|buenos d[ií]as/i.test(name);
if (variedInjury.days.some((day, index) => index > 0 &&
  day.exercises.some((item) => hinge(item.name)) && variedInjury.days[index - 1].exercises.some((item) => hinge(item.name)))) {
  assert.ok(variedInjury.workoutAdaptations.some((item) => item.kind === "review" &&
    item.reasons.some((reason) => reason.includes("patrones de movimiento"))));
}
assert.throws(() => generateInitialPlan(shoulderSplitProfile, catalog), PlanningAvailabilityError);
assert.throws(() => parsePlanningProfile({ workout_distribution: "invalid" }), PlanningAvailabilityError);
assert.equal(parsePlanningProfile({ workout_distribution: "torso_leg_torso" }).workoutDistribution, "torso_leg_torso");
assert.equal(parsePlanningProfile({}).workoutDistribution, "full_body");
assert.throws(() => parsePlanningProfile({ workout_distribution_four: "invalid" }), PlanningAvailabilityError);
assert.equal(parsePlanningProfile({}).workoutDistributionFour, "automatic");
assert.throws(() => parsePlanningProfile({ workout_distribution_five: "invalid" }), PlanningAvailabilityError);
assert.equal(parsePlanningProfile({}).workoutDistributionFive, "automatic");
assert.equal(parsePlanningProfile({ workout_distribution_five: "upper_lower_push_pull" }).workoutDistributionFive, "upper_lower_push_pull");
assert.throws(() => parsePlanningProfile({ workout_distribution_six: "invalid" }), PlanningAvailabilityError);
assert.equal(parsePlanningProfile({}).workoutDistributionSix, "automatic");
assert.equal(parsePlanningProfile({ workout_distribution_six: "push_pull_legs" }).workoutDistributionSix, "push_pull_legs");
assert.deepEqual(parsePlanningProfile({ sleep_hours: 4 }), parsePlanningProfile({}));

const fourFullBodyProfile = { ...base, daysPerWeek: 4, sessionMinutes: 45, trainingPlace: "Gimnasio", trainingEquipment: gym, workoutDistributionFour: "full_body" as const };
const fourFullBody = generateInitialPlan(fourFullBodyProfile, catalog, { allowAdaptation: true });
assert.deepEqual(fourFullBody.days.map((day) => day.name), ["Cuerpo completo A", "Cuerpo completo B", "Cuerpo completo C", "Cuerpo completo D"]);
const fourSets = new Map<string, number>();
for (const day of fourFullBody.days) {
  const groups = day.exercises.map((item) => byName.get(item.name)?.primaryMuscle);
  assert.ok(groups.includes("quadriceps") && groups.includes("pectorals") && groups.includes("lats") && groups.includes("deltoids"));
  for (const item of day.exercises) {
    assert.ok(item.sets >= 3);
    const group = byName.get(item.name)?.primaryMuscle;
    if (group) fourSets.set(group, (fourSets.get(group) ?? 0) + item.sets);
  }
}
assert.ok((fourSets.get("pectorals") ?? 0) >= 12);
const fourChestPriority = generateInitialPlan({ ...fourFullBodyProfile, priorities: ["pecho"] }, catalog, { allowAdaptation: true });
assert.ok(fourChestPriority.days.flatMap((day) => day.exercises)
  .filter((item) => byName.get(item.name)?.primaryMuscle === "pectorals")
  .reduce((sum, item) => sum + item.sets, 0) > fourSets.get("pectorals")!);
const fourShort = generateInitialPlan({ ...fourFullBodyProfile, sessionMinutes: 10 }, catalog, { allowAdaptation: true });
assert.ok(fourShort.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
assert.ok(fourShort.days.every((day) => estimateStrengthSeconds(day.exercises) <= 11 * 60));
assert.ok(fourShort.workoutAdaptations.some((item) => item.kind === "review"));
const shoulderFullBodyProfile = { ...fourFullBodyProfile, restrictions: ["shoulder_injury"] };
assertInjuryAdaptation(shoulderFullBodyProfile, generateInitialPlan(shoulderFullBodyProfile, catalog, { allowAdaptation: true }));

const fourSplit = generateInitialPlan({ ...fourFullBodyProfile, workoutDistributionFour: "muscle_groups", sessionMinutes: 90, priorities: ["pecho", "espalda"] }, catalog, { allowAdaptation: true });
const fourSplitGroups = fourSplit.days[3].exercises.map((item) => byName.get(item.name)?.primaryMuscle);
assert.ok(fourSplitGroups.includes("deltoids") && fourSplitGroups.includes("pectorals") && fourSplitGroups.includes("lats"));
assert.deepEqual(fourSplit.days.slice(0, 3).map((day) => day.name), ["Pecho y tríceps", "Espalda y bíceps", "Piernas y glúteos A"]);
const fourSplitShort = generateInitialPlan({ ...fourFullBodyProfile, workoutDistributionFour: "muscle_groups", sessionMinutes: 10, priorities: ["pecho", "espalda"] }, catalog, { allowAdaptation: true });
assert.ok(fourSplitShort.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
assert.ok(fourSplitShort.days.every((day) => estimateStrengthSeconds(day.exercises) <= 11 * 60));
assert.ok(fourSplitShort.workoutAdaptations.some((item) => item.kind === "review"));
const splitFourNoShoulderPlan = generateInitialPlan({ ...fourFullBodyProfile, workoutDistributionFour: "muscle_groups", sessionMinutes: 90 }, catalog.filter((item) => item.primaryMuscle !== "deltoids"), { allowAdaptation: true });
assert.ok(splitFourNoShoulderPlan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("hombros en la cuarta sesión"))));

const legacyFiveProfile = { ...base, daysPerWeek: 5, trainingPlace: "Gimnasio", trainingEquipment: gym };
assert.deepEqual(
  generateInitialPlan({ ...legacyFiveProfile, workoutDistributionFive: "automatic" }, catalog, { allowAdaptation: true }).days,
  generateInitialPlan(legacyFiveProfile, catalog, { allowAdaptation: true }).days,
);
for (const workoutDistributionFive of ["muscle_groups", "upper_lower_push_pull"] as const) {
  const profile = { ...base, daysPerWeek: 5, sessionMinutes: 45, trainingPlace: "Gimnasio", trainingEquipment: gym, workoutDistributionFive };
  const plan = generateInitialPlan(profile, catalog, { allowAdaptation: true });
  assert.equal(plan.days.length, 5);
  assert.match(plan.days[1].name, /cuádriceps/);
  assert.match(plan.days[4].name, /posterior/);
  const directSets = (index: number, group: string) => plan.days[index].exercises.reduce((total, item) =>
    total + (byName.get(item.name)?.primaryMuscle === group ? item.sets : 0), 0);
  assert.ok(directSets(1, "quadriceps") > directSets(1, "hamstrings"));
  assert.ok(directSets(4, "hamstrings") > directSets(4, "quadriceps"), JSON.stringify(plan.days[4]));
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
  const crunch = plan.days.flatMap((day) => day.exercises).find((item) => item.name === "Crunch en máquina");
  assert.ok(crunch && !crunch.repetitions.includes("segundos"));
  const shortWithoutPriority = generateInitialPlan({ ...profile, experience: "Entre 1 y 3 años", sessionMinutes: 25 }, catalog, { allowAdaptation: true });
  const shortWithPriority = generateInitialPlan({ ...profile, experience: "Entre 1 y 3 años", sessionMinutes: 25, priorities: ["triceps"] }, catalog, { allowAdaptation: true });
  const tricepsSets = (days: typeof plan.days) => days[0].exercises.reduce((total, item) =>
    total + (byName.get(item.name)?.primaryMuscle === "triceps" ? item.sets : 0), 0);
  if (workoutDistributionFive === "muscle_groups") assert.ok(tricepsSets(shortWithPriority.days) >= tricepsSets(shortWithoutPriority.days));
  for (const day of plan.days) for (const item of day.exercises) {
    const entry = byName.get(item.name)!;
    assert.ok(isPlanningExerciseCompatible(entry, [], gym, true));
  }
  const priorityPlan = generateInitialPlan({ ...profile, priorities: ["piernas"] }, catalog, { allowAdaptation: true });
  const totalFor = (days: typeof plan.days, group: string) => days.flatMap((day) => day.exercises)
    .reduce((total, item) => total + (byName.get(item.name)?.primaryMuscle === group ? item.sets : 0), 0);
  assert.ok(totalFor(priorityPlan.days, "quadriceps") > totalFor(plan.days, "quadriceps"));
  assert.ok(totalFor(priorityPlan.days, "hamstrings") > totalFor(plan.days, "hamstrings"));
  const short = generateInitialPlan({ ...profile, sessionMinutes: 10 }, catalog, { allowAdaptation: true });
  assert.ok(short.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
  assert.ok(short.days.every((day) => estimateStrengthSeconds(day.exercises) <= 11 * 60));
  assert.ok(short.workoutAdaptations.some((item) => item.kind === "review"));
  const noHamstrings = generateInitialPlan(profile, catalog.filter((item) => item.primaryMuscle !== "hamstrings"), { allowAdaptation: true });
  assert.ok(noHamstrings.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("isquiotibiales")));
  assert.ok(noHamstrings.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => /énfasis previsto|distribución elegida/.test(reason))));
  const shoulderFiveProfile = { ...profile, restrictions: ["shoulder_injury"] };
  const shoulderFive = generateInitialPlan(shoulderFiveProfile, catalog, { allowAdaptation: true });
  assertInjuryAdaptation(shoulderFiveProfile, shoulderFive);
  const shoulderFiveGroups = new Set(shoulderFive.days.flatMap((day) => day.exercises.map((item) => byName.get(item.name)?.primaryMuscle)));
  assert.ok(shoulderFiveGroups.has("biceps") && shoulderFiveGroups.has("triceps"));
  assert.ok(shoulderFiveGroups.has("quadriceps") && (shoulderFiveGroups.has("hamstrings") || shoulderFiveGroups.has("glutes")));
  const kneeBack = generateInitialPlan({ ...profile, restrictions: ["knee_injury", "back_injury"] }, catalog, { allowAdaptation: true });
  const legDays = kneeBack.days.filter((day) => day.exercises.some((item) =>
    ["quadriceps", "hamstrings", "glutes", "calves"].includes(byName.get(item.name)?.primaryMuscle ?? "")));
  assert.ok(legDays.length >= 2, "Debe repartirse el trabajo de piernas disponible, sin concentrarlo en una sola sesión.");
  const homePlan = generateInitialPlan({ ...profile, trainingPlace: "Casa", trainingEquipment: [] }, catalog, { allowAdaptation: true });
  assert.ok(homePlan.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda") && item.missingGroups.includes("hombros")));
  const aliases = [...catalog, exercise("Flexiones", "pectorals"), exercise("Flexiones de pecho", "pectorals")];
  const aliasPlan = generateInitialPlan({ ...profile, trainingPlace: "Casa", trainingEquipment: [] }, aliases, { allowAdaptation: true });
  assert.ok(aliasPlan.days.every((day) => new Set(day.exercises.map((item) => twoDayVarietyKey(item.name))).size === day.exercises.length));
}

const legacySixProfile = { ...base, daysPerWeek: 6, trainingPlace: "Gimnasio", trainingEquipment: gym };
assert.deepEqual(
  generateInitialPlan({ ...legacySixProfile, workoutDistributionSix: "automatic" }, catalog, { allowAdaptation: true }),
  generateInitialPlan(legacySixProfile, catalog, { allowAdaptation: true }),
);
for (const workoutDistributionSix of ["muscle_groups", "push_pull_legs"] as const) {
  const profile = { ...legacySixProfile, workoutDistributionSix };
  const plan = generateInitialPlan(profile, catalog, { allowAdaptation: true });
  assert.equal(plan.days.length, 6);
  const legIndices = workoutDistributionSix === "push_pull_legs" ? [2, 5] : [1, 5];
  if (workoutDistributionSix === "push_pull_legs") {
    assert.match(plan.days[0].name, /^Empuje A/);
    assert.match(plan.days[1].name, /^Tracción A/);
    assert.match(plan.days[3].name, /^Empuje B/);
    assert.match(plan.days[4].name, /^Tracción B/);
  } else {
    assert.match(plan.days[0].name, /^Pecho/);
    assert.match(plan.days[2].name, /^Torso/);
    assert.match(plan.days[3].name, /^Hombros/);
    assert.match(plan.days[4].name, /^Espalda/);
  }
  const directSets = (index: number, group: string) => plan.days[index].exercises.reduce((total, item) =>
    total + (byName.get(item.name)?.primaryMuscle === group ? item.sets : 0), 0);
  assert.ok(directSets(legIndices[0], "quadriceps") > directSets(legIndices[0], "hamstrings"));
  assert.ok(directSets(legIndices[1], "hamstrings") > directSets(legIndices[1], "quadriceps"));
  for (const day of plan.days) {
    assert.ok(day.exercises.length);
    assert.equal(new Set(day.exercises.map((item) => twoDayVarietyKey(item.name))).size, day.exercises.length);
    for (const item of day.exercises) {
      const entry = byName.get(item.name)!;
      assert.ok(isPlanningExerciseCompatible(entry, [], gym, true), item.name);
      assert.ok(item.sets >= 3);
    }
  }
  const priorityPlan = generateInitialPlan({ ...profile, priorities: ["piernas"] }, catalog, { allowAdaptation: true });
  const totalFor = (days: typeof plan.days, group: string) => days.flatMap((day) => day.exercises)
    .reduce((total, item) => total + (byName.get(item.name)?.primaryMuscle === group ? item.sets : 0), 0);
  assert.ok(totalFor(priorityPlan.days, "quadriceps") > totalFor(plan.days, "quadriceps"));
  assert.ok(totalFor(priorityPlan.days, "hamstrings") > totalFor(plan.days, "hamstrings"));
  const short = generateInitialPlan({ ...profile, sessionMinutes: 10 }, catalog, { allowAdaptation: true });
  assert.ok(short.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
  assert.ok(short.days.every((day) => estimateStrengthSeconds(day.exercises) <= 11 * 60));
  assert.ok(short.workoutAdaptations.some((item) => item.kind === "review"));
  const noHamstrings = generateInitialPlan(profile, catalog.filter((item) => item.primaryMuscle !== "hamstrings"), { allowAdaptation: true });
  assert.ok(noHamstrings.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => /énfasis previsto|distribución elegida/.test(reason))));
  const injuredProfile = { ...profile, restrictions: ["shoulder_injury"] };
  const injured = generateInitialPlan(injuredProfile, catalog, { allowAdaptation: true });
  assertInjuryAdaptation(injuredProfile, injured);
  assert.ok(injured.days.flatMap((day) => day.exercises).some((item) => byName.get(item.name)?.primaryMuscle === "biceps"));
  const limited = generateInitialPlan({ ...profile, trainingPlace: "Casa", trainingEquipment: [] }, catalog, { allowAdaptation: true });
  assert.ok(limited.days.length > 0 && limited.days.every((day) => day.exercises.length > 0));
  assert.ok(limited.days.flatMap((day) => day.exercises).every((item) => isPlanningExerciseCompatible(byName.get(item.name)!, [], [], true)));
  assert.ok(limited.workoutAdaptations.some((item) => item.kind === "review"));
  const sparse = generateInitialPlan({ ...profile, restrictions: ["shoulder_injury"] }, [catalog[0], catalog[17]], { allowAdaptation: true });
  assert.equal(sparse.days.length, 6);
  assert.ok(sparse.days.every((day) => day.exercises.length >= 2));
  assert.ok(sparse.days.some((day) => day.exercises.some((item) => item.sets === 4)),
    "La repetición entre sesiones no impone por sí sola un tope de tres series.");
  assert.ok(sparse.workoutAdaptations.some((item) => item.kind === "review" &&
    item.reasons.some((reason) => reason.includes("sesiones consecutivas comparten músculos principales"))));
  assert.ok(sparse.workoutAdaptations.some((item) => item.kind === "coverage"));
}

for (const [place, equipment] of [["Casa", home], ["Gimnasio", gym]] as const) {
  for (const experience of ["Nunca he entrenado", "Entre 1 y 3 años"]) {
    const level = experience === "Nunca he entrenado" ? "beginner" : "intermediate";
    for (const daysPerWeek of [2, 3, 4, 5, 6]) for (const sessionMinutes of [30, 45, 60]) {
      const profile = { ...base, trainingPlace: place, trainingEquipment: equipment, experience, daysPerWeek, sessionMinutes };
      const plan = generateInitialPlan(profile, catalog, { allowAdaptation: true });
      const template = workoutTemplates.find((item) => item.place === place && item.level === level && item.days.length === daysPerWeek)!;
      const autoDays = daysPerWeek === 2 || daysPerWeek === 3 ? automaticFullBodySessions(place, level, daysPerWeek) : template.days;
      const allowed = new Set([...autoDays, ...workoutReplacementSessions(place, level)].flatMap((day) =>
        day.exercises.flatMap((item) => [item.name, ...(item.alternatives ?? [])])));
      const adapted = plan.structure.startsWith("Rutina adaptada");
      if (!adapted) assert.match(plan.structure, new RegExp(template.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.ok(plan.days.length > 0 && plan.days.length <= daysPerWeek);
      if (!adapted && daysPerWeek <= 3) assert.ok(plan.days.every((day) => day.name.startsWith("Cuerpo completo")));
      for (const day of plan.days) {
        assert.ok(day.exercises.length);
        assert.ok(estimateStrengthSeconds(day.exercises) <= sessionMinutes * 60 * 1.1);
        assert.equal(new Set(day.exercises.map((item) => item.name)).size, day.exercises.length);
        for (const item of day.exercises) {
          const entry = byName.get(item.name);
          assert.ok(entry && (adapted || allowed.has(item.name) || [0, 1, 2, 3, 4, 5, 6].some((slot) =>
            [0, 1].some((day) => fullBodyCandidateTier(entry, slot, day, daysPerWeek) !== null)) ||
            (daysPerWeek <= 3 && item.name === "Caminata de isquiotibiales desde puente") ||
            (daysPerWeek === 3 && item.name === "Extensión de espalda tipo Superman")) &&
            isPlanningExerciseCompatible(entry, [], equipment, level === "beginner"), item.name);
          assert.ok(item.sets >= 3 && item.sets <= 5);
          if (item.sets === 5) {
            assert.ok(day.exercises.length <= 3);
            assert.ok(plan.workoutAdaptations.some((adaptation) => adaptation.kind === "review" &&
              adaptation.reasons.some((reason) => reason.includes("cinco o más series"))));
            assert.equal(canApplyWorkoutAdaptationAutomatically(profile, catalog, plan), false);
          }
          if (item.name === "Plancha abdominal") assert.equal(item.repetitions, "20-30 segundos");
        }
      }
    }
  }
}

for (const restrictions of [
  ["shoulder_injury"], ["knee_injury"], ["back_injury"], ["elbow_injury"],
  ["ankle_injury"], ["neck_injury"], ["wrist_injury"], ["shoulder_injury", "knee_injury"],
]) {
  for (const daysPerWeek of [2, 4, 6]) {
    const profile = { ...base, trainingPlace: "Gimnasio", trainingEquipment: gym, restrictions, daysPerWeek };
    const plan = generateInitialPlan(profile, catalog, { allowAdaptation: true });
    assert.ok(plan.days.length > 0 && plan.days.length <= daysPerWeek);
    assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("profesional"))));
    for (const day of plan.days) {
      assert.ok(day.exercises.length && estimateStrengthSeconds(day.exercises) <= profile.sessionMinutes * 60 * 1.1);
      for (const item of day.exercises) {
        const row = byName.get(item.name);
        assert.ok(row && isPlanningExerciseCompatible(row, restrictions, gym, true), item.name);
      }
    }
  }
}
const shoulder = generateInitialPlan({ ...base, daysPerWeek: 4, trainingPlace: "Gimnasio", trainingEquipment: gym, restrictions: ["shoulder_injury"] }, catalog, { allowAdaptation: true });
assert.ok(shoulder.days.some((day) => day.exercises.some((item) => byName.get(item.name)?.primaryMuscle === "biceps")));
assert.ok(shoulder.days.every((day) => day.exercises.every((item) =>
  !byName.get(item.name)?.restrictions.includes("shoulder_injury"))));
const sparseProfile = { ...base, daysPerWeek: 5, trainingPlace: "Gimnasio", trainingEquipment: gym, restrictions: ["shoulder_injury"], workoutDistributionFive: "muscle_groups" as const };
const sparse = generateInitialPlan(sparseProfile, [catalog[0], catalog[17]], { allowAdaptation: true });
assert.equal(sparse.days.length, 5);
assert.ok(sparse.workoutAdaptations.some((item) => item.kind === "review" &&
  item.reasons.some((reason) => reason.includes("sesiones consecutivas comparten músculos principales"))));
assert.throws(() => generateInitialPlan(sparseProfile, [catalog[0]], { allowAdaptation: true }), PlanningAvailabilityError);
assert.throws(() => generateInitialPlan(sparseProfile, [catalog[9]], { allowAdaptation: true }), PlanningAvailabilityError);
const shoulderSupport = exercise("Plancha con toque de hombro", "core");
const shoulderSecondary = { ...exercise("Curl de bíceps con hombro implicado", "biceps"), muscleGroups: ["biceps", "deltoids"] };
const guarded = generateInitialPlan(sparseProfile, [...catalog, shoulderSupport, shoulderSecondary], { allowAdaptation: true });
assert.equal(isPlanningExerciseCompatible(shoulderSupport, ["shoulder_injury"], gym, true), true);
assert.equal(isPlanningExerciseCompatible(shoulderSecondary, ["shoulder_injury"], gym, true), true);
assert.ok(guarded.days.length > 0);
const noBack = generateInitialPlan({ ...base, daysPerWeek: 4, trainingPlace: "Casa", trainingEquipment: [] }, catalog, { allowAdaptation: true });
assert.ok(noBack.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
assert.ok(noBack.days.every((day) => day.exercises.length));

const weightedCatalog = [
  ...catalog.map((item) => item.name === "Press de hombros con mancuernas" ? { ...item, equipment: ["dumbbell", "bench"] as ExerciseEquipment[], difficulty: "intermediate" } : item),
  exercise("Remo con mancuerna", "lats", ["dumbbell", "bench"], ["back_injury"]),
  exercise("Press banca con mancuernas", "pectorals", ["dumbbell", "bench"], ["shoulder_injury"]),
  { ...exercise("Press inclinado con mancuernas", "pectorals", ["dumbbell", "incline_bench"], ["shoulder_injury"]), difficulty: "intermediate" },
  exercise("Press de hombros con banda elástica", "deltoids", ["resistance_band"], ["shoulder_injury"]),
];
const weightedProfile = {
  ...base, experience: "Entre 1 y 3 años", trainingPlace: "Casa", daysPerWeek: 2, sessionMinutes: 60,
  trainingEquipment: ["dumbbell", "bench", "backpack", "resistance_band", "kettlebell", "step"] as ExerciseEquipment[],
};
const weightedPlan = generateInitialPlan(weightedProfile, weightedCatalog, { allowAdaptation: true });
assert.equal(weightedPlan.days.flatMap((day) => day.exercises).filter((item) => item.name === "Remo con mancuerna").length, 1);
assert.ok(weightedPlan.workoutAdaptations.some((item) => item.kind === "review" &&
  item.reasons.some((reason) => reason.includes("Se repiten") && reason.includes("Press banca con mancuernas"))));
const normalPushups = generateInitialPlan(weightedProfile, [...weightedCatalog, exercise("Flexiones de pecho", "pectorals")], { allowAdaptation: true });
assert.ok(normalPushups.days.every((day) => day.exercises.some((item) => item.name === "Press banca con mancuernas")));
assert.ok(normalPushups.days.every((day) => day.exercises.every((item) => item.name !== "Flexiones de pecho")));
for (const experience of ["Nunca he entrenado", "Entre 1 y 3 años"]) {
  const plan = generateInitialPlan({ ...weightedProfile, experience }, weightedCatalog, { allowAdaptation: true });
  assert.equal(plan.days.flatMap((day) => day.exercises).filter((item) => item.name === "Press banca con mancuernas").length, 2);
  const incline = generateInitialPlan({ ...weightedProfile, experience, trainingEquipment: ["dumbbell", "incline_bench", "backpack", "resistance_band", "kettlebell", "step"] }, weightedCatalog, { allowAdaptation: true });
  assert.equal(incline.days.flatMap((day) => day.exercises).filter((item) => item.name === "Press banca con mancuernas").length, experience === "Nunca he entrenado" ? 2 : 1);
  assert.equal(incline.days.flatMap((day) => day.exercises).filter((item) => item.name === "Press inclinado con mancuernas").length, experience === "Nunca he entrenado" ? 0 : 1);
}
const bandPlan = generateInitialPlan({ ...weightedProfile, trainingEquipment: ["backpack", "resistance_band", "kettlebell", "step"] }, weightedCatalog, { allowAdaptation: true });
assert.ok(bandPlan.days.some((day) => day.exercises.some((item) => item.name === "Remo inclinado con mochila")));
assert.ok(bandPlan.days.every((day) => day.exercises.some((item) => item.name === "Flexiones en pared")));
assert.ok(bandPlan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("peso corporal") && reason.includes("Flexiones en pared"))));
const minimumPlan = generateInitialPlan({ ...weightedProfile, sessionMinutes: 30 }, weightedCatalog, { allowAdaptation: true });
assert.ok(minimumPlan.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
assert.ok(minimumPlan.days.every((day) => estimateStrengthSeconds(day.exercises) <= 30 * 60 * 1.1));
const shorterPlan = generateInitialPlan({ ...weightedProfile, sessionMinutes: 45 }, weightedCatalog, { allowAdaptation: true });
const longerPlan = generateInitialPlan({ ...weightedProfile, sessionMinutes: 90 }, weightedCatalog, { allowAdaptation: true });
for (const plan of [shorterPlan, longerPlan]) {
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
}
assert.ok(shorterPlan.days.reduce((total, day) => total + day.exercises.reduce((sum, item) => sum + item.sets, 0), 0) >
  minimumPlan.days.reduce((total, day) => total + day.exercises.reduce((sum, item) => sum + item.sets, 0), 0));
for (const experience of ["Nunca he entrenado", "Entre 1 y 3 años"]) {
  const plan = generateInitialPlan({ ...weightedProfile, experience, sessionMinutes: 90 }, weightedCatalog, { allowAdaptation: true });
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.sets <= 4)));
}
const unavailablePress = generateInitialPlan(weightedProfile, weightedCatalog.filter((item) => item.name !== "Press banca con mancuernas"), { allowAdaptation: true });
assert.ok(unavailablePress.days.every((day) => day.exercises.some((item) => item.name === "Flexiones en pared")));
const shoulderPlan = generateInitialPlan({ ...weightedProfile, daysPerWeek: 4 }, weightedCatalog, { allowAdaptation: true });
assert.ok(shoulderPlan.days.find((day) => day.name === "Hombros y brazos")?.exercises.some((item) => item.name === "Press de hombros con mancuernas"));
assert.ok(shoulderPlan.days.find((day) => day.name === "Pecho y tríceps")?.exercises.some((item) => item.name === "Press banca con mancuernas"));
const noBenchPlan = generateInitialPlan({ ...weightedProfile, daysPerWeek: 4, trainingEquipment: ["dumbbell", "backpack", "resistance_band", "kettlebell", "step"] }, weightedCatalog, { allowAdaptation: true });
if (noBenchPlan.structure.startsWith("Rutina adaptada")) {
  assert.ok(noBenchPlan.days.every((day) => day.exercises.every((item) =>
    isPlanningExerciseCompatible(weightedCatalog.find((entry) => entry.name === item.name)!, [], ["dumbbell", "backpack", "resistance_band", "kettlebell", "step"], true))));
} else {
  assert.ok(noBenchPlan.days.find((day) => day.name === "Hombros y brazos")?.exercises.some((item) => item.name === "Press de hombros con banda elástica"));
}
const restrictedWeightedPlan = generateInitialPlan({ ...weightedProfile, restrictions: ["back_injury"] }, weightedCatalog, { allowAdaptation: true });
assert.ok(restrictedWeightedPlan.days.every((day) => day.exercises.every((item) => item.name !== "Remo con mancuerna")));
const restrictedPressPlan = generateInitialPlan({ ...weightedProfile, restrictions: ["shoulder_injury"] }, weightedCatalog, { allowAdaptation: true });
assert.ok(restrictedPressPlan.days.every((day) => day.exercises.every((item) =>
  weightedCatalog.find((entry) => entry.name === item.name)?.primaryMuscle !== "deltoids")));

assert.throws(() => generateInitialPlan({ ...base, trainingPlace: "Casa" }, catalog), PlanningAvailabilityError);
assert.throws(() => generateInitialPlan({ ...base, trainingPlace: "Casa", trainingEquipment: [] }, [catalog[1]], { allowAdaptation: true }), PlanningAvailabilityError);
assert.throws(() => generateInitialPlan({ ...base, trainingPlace: "Casa", trainingEquipment: [], restrictions: ["unknown_injury"] }, catalog, { allowAdaptation: true }), PlanningAvailabilityError);

const normalProfile = { ...base, daysPerWeek: 2, trainingPlace: "Gimnasio", trainingEquipment: gym, sessionMinutes: 60 };
const normal = generateInitialPlan(normalProfile, catalog, { allowAdaptation: true });
assert.equal(estimateStrengthSeconds(Array.from({ length: 6 }, () => ({ sets: 4, restSeconds: 60 }))), 45 * 60 + 30);
const fit45 = generateInitialPlan({ ...normalProfile, experience: "Entre 1 y 3 años", sessionMinutes: 45 }, catalog, { allowAdaptation: true });
assert.ok(fit45.days.every((day) => day.exercises.length >= 6 && day.exercises.every((item) => item.sets >= 3)));
assert.ok(fit45.days.every((day) => estimateStrengthSeconds(day.exercises) >= 45 * 60 * 0.8 &&
  estimateStrengthSeconds(day.exercises) <= 45 * 60 * 1.1));
const parsedTraining = parsePlanningProfile({ experience: "Más de 5 años", training_continuity: continuityOptions[1], training_technique: "dato legado" });
assert.equal(parsedTraining.trainingContinuity, continuityOptions[1]);
assert.equal("trainingTechnique" in parsedTraining, false);
const experienced = { ...normalProfile, experience: "Más de 5 años" };
const legacyPlan = generateInitialPlan(experienced, catalog, { allowAdaptation: true });
const returningPlan = generateInitialPlan({ ...experienced, trainingContinuity: continuityOptions[1] }, catalog, { allowAdaptation: true });
const legacyTechniqueProfile = { ...experienced, trainingContinuity: continuityOptions[0], training_technique: "Necesito ayuda con la técnica o las cargas" };
const regularPlan = generateInitialPlan(legacyTechniqueProfile, catalog, { allowAdaptation: true });
assert.notDeepEqual(returningPlan.days, legacyPlan.days);
assert.deepEqual(regularPlan.days, legacyPlan.days);
assert.ok(returningPlan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("continuidad"))));
const foodChanged = generateInitialPlan({ ...normalProfile, age: 45, weightKg: 90, mealCount: 5 }, catalog, { allowAdaptation: true });
assert.deepEqual(normal.days, foodChanged.days);
for (const daysPerWeek of [2, 3]) {
  const profile = { ...normalProfile, daysPerWeek };
  const baseline = generateInitialPlan(profile, catalog, { allowAdaptation: true });
  const priority = generateInitialPlan({ ...profile, priorities: ["pecho"] }, catalog, { allowAdaptation: true });
  const chestSets = (days: typeof baseline.days) => days.flatMap((day) => day.exercises)
    .filter((item) => byName.get(item.name)?.primaryMuscle === "pectorals")
    .reduce((sum, item) => sum + item.sets, 0);
  assert.ok(chestSets(priority.days) > chestSets(baseline.days), `${daysPerWeek} días: priorizar pecho debe influir en el reparto`);
}
const variedCatalog = [
  ...catalog,
  exercise("Peso muerto con banda elástica", "hamstrings", ["resistance_band"]),
  exercise("Sentadilla goblet con mancuerna", "quadriceps", ["dumbbell"]),
  exercise("Press banca con mancuernas", "pectorals", ["dumbbell", "bench"]),
  exercise("Press de hombros en polea", "deltoids", ["cable_machine"]),
  exercise("Press de hombros con banda elástica", "deltoids", ["resistance_band"]),
  exercise("Plancha lateral", "core"),
  exercise("Plancha con toque de hombro", "core"),
];
for (const daysPerWeek of [2, 3]) {
  const plan = generateInitialPlan({ ...normalProfile, daysPerWeek }, variedCatalog, { allowAdaptation: true });
  const names = plan.days.flatMap((day) => day.exercises.map((item) => item.name));
  assert.ok(plan.days.every((day) => new Set(day.exercises.map((item) => item.name)).size === day.exercises.length));
  if (new Set(names).size !== names.length) {
    assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("Se repiten"))));
  }
  assert.ok(plan.days.every((day) => day.exercises.some((item) => variedCatalog.find((entry) => entry.name === item.name)?.primaryMuscle === "deltoids")));
}
const limitedShoulders = variedCatalog.filter((item) => item.primaryMuscle !== "deltoids" || item.name === "Press de hombros con mancuernas");
const repeatedShoulders = generateInitialPlan({ ...normalProfile, daysPerWeek: 2 }, limitedShoulders, { allowAdaptation: true });
assert.ok(repeatedShoulders.days.every((day) => day.exercises.some((item) => item.name === "Press de hombros con mancuernas")));
assert.ok(repeatedShoulders.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("Se repiten") && reason.includes("Press de hombros con mancuernas"))));
const withoutShoulders = generateInitialPlan({ ...normalProfile, daysPerWeek: 2 }, variedCatalog.filter((item) => item.primaryMuscle !== "deltoids"), { allowAdaptation: true });
assert.ok(withoutShoulders.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("hombros")));
const coreAliases = [...variedCatalog.filter((item) => item.primaryMuscle !== "core" || item.name === "Plancha abdominal"), exercise("Plancha", "core")];
const repeatedCore = generateInitialPlan({ ...normalProfile, daysPerWeek: 2 }, coreAliases, { allowAdaptation: true });
assert.ok(repeatedCore.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("Se repiten") && reason.includes("Plancha abdominal"))));
const restrictedFullBody = generateInitialPlan({ ...normalProfile, daysPerWeek: 2, restrictions: ["shoulder_injury"] }, variedCatalog, { allowAdaptation: true });
assert.ok(restrictedFullBody.days.every((day) => day.exercises.every((item) => variedCatalog.find((entry) => entry.name === item.name)?.primaryMuscle !== "deltoids")));
const inclineRows = generateInitialPlan({
  ...weightedProfile, trainingEquipment: ["dumbbell", "incline_bench"],
}, weightedCatalog, { allowAdaptation: true });
assert.deepEqual(inclineRows.days.map((day) => day.exercises.find((item) =>
  ["Remo con mancuerna", "Remo con mancuernas en banco inclinado"].includes(item.name))?.name),
["Remo con mancuerna", "Remo con mancuernas en banco inclinado"]);
const flatBenchRows = generateInitialPlan({
  ...weightedProfile, trainingEquipment: ["dumbbell", "bench"],
}, weightedCatalog, { allowAdaptation: true });
assert.ok(flatBenchRows.days.every((day) => day.exercises.every((item) => item.name !== "Remo con mancuernas en banco inclinado")));

const expandedCatalog = [
  exercise("Sentadilla goblet con mancuerna", "quadriceps", ["dumbbell"]),
  exercise("Bisagra de cadera con mancuernas hasta las rodillas", "hamstrings", ["dumbbell"]),
  exercise("Flexiones de pecho", "pectorals"),
  exercise("Aperturas con mancuernas", "pectorals", ["dumbbell", "bench"]),
  { ...exercise("Remo renegado con mancuernas", "lats", ["dumbbell"], ["wrist_injury", "back_injury"]), difficulty: "intermediate" },
  exercise("Elevaciones laterales con mancuernas", "deltoids", ["dumbbell"]),
  exercise("Curl martillo cruzado con mancuerna", "biceps", ["dumbbell"]),
  exercise("Press francés con mancuernas tumbado", "triceps", ["dumbbell", "bench"]),
  exercise("Crunch abdominal", "core"),
];
const expandedProfile = { ...weightedProfile, trainingEquipment: ["dumbbell", "bench"] as ExerciseEquipment[] };
const expanded = generateInitialPlan(expandedProfile, expandedCatalog, { allowAdaptation: true });
assert.ok(expanded.days.every((day) => day.exercises.some((item) => item.name === "Remo renegado con mancuernas")));
assert.ok(expanded.days[0].exercises.some((item) => item.name === "Curl martillo cruzado con mancuerna"));
assert.ok(expanded.days[1].exercises.some((item) => item.name === "Press francés con mancuernas tumbado"));
assert.ok(expanded.days.every((day) => day.exercises.some((item) => item.name === "Crunch abdominal" && item.repetitions === "8-12")));
assert.ok(expanded.days.every((day) => day.exercises.some((item) => item.name === "Flexiones de pecho") &&
  day.exercises.every((item) => item.name !== "Aperturas con mancuernas")));
const standardRow = exercise("Remo con mancuerna", "lats", ["dumbbell", "bench"]);
const preferredRows = generateInitialPlan(expandedProfile, [...expandedCatalog, standardRow], { allowAdaptation: true });
assert.ok(preferredRows.days.every((day) => day.exercises.some((item) => item.name === standardRow.name) &&
  day.exercises.every((item) => item.name !== "Remo renegado con mancuernas")));
const beginnerExpanded = generateInitialPlan({ ...expandedProfile, experience: "Nunca he entrenado" }, expandedCatalog, { allowAdaptation: true });
assert.ok(beginnerExpanded.days.every((day) => day.exercises.every((item) => item.name !== "Remo renegado con mancuernas")));
assert.ok(beginnerExpanded.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
const thighRow = exercise("Remo a una mano con mancuerna y apoyo en el muslo", "lats", ["dumbbell"], ["knee_injury"]);
const dumbbellBeginner = { ...base, daysPerWeek: 2, trainingPlace: "Casa", trainingEquipment: ["dumbbell"] as ExerciseEquipment[] };
const withThighRow = [...expandedCatalog, standardRow, thighRow];
const noBenchBeginner = generateInitialPlan(dumbbellBeginner, withThighRow, { allowAdaptation: true });
assert.ok(noBenchBeginner.days.every((day) => day.exercises.some((item) => item.name === thighRow.name)));
assert.ok(!noBenchBeginner.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
for (const profile of [{ ...dumbbellBeginner, trainingEquipment: [] }, { ...dumbbellBeginner, restrictions: ["knee_injury"] }]) {
  const plan = generateInitialPlan(profile, withThighRow, { allowAdaptation: true });
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.name !== thighRow.name)));
  assert.ok(plan.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
}
const bodyweightCatalog = [
  exercise("Sentadilla con peso corporal", "quadriceps"),
  exercise("Zancada atrás sin carga", "quadriceps", [], ["knee_injury"]),
  exercise("Zancada lateral sin carga", "quadriceps", [], ["knee_injury"]),
  exercise("Puente de glúteos con peso corporal", "glutes"),
  exercise("Puente de glúteos a una pierna", "glutes"),
  exercise("Flexiones de pecho", "pectorals", [], ["shoulder_injury"]),
  exercise("Flexiones con manos abiertas", "pectorals", [], ["shoulder_injury"]),
  exercise("Flexiones en pared", "pectorals", [], ["shoulder_injury"]),
  exercise("Elevación de brazos en T tumbado", "deltoids", [], ["shoulder_injury"]),
  exercise("Elevación de brazos en W tumbado", "deltoids", [], ["shoulder_injury"]),
  exercise("Elevación de brazos en Y tumbado", "deltoids", [], ["shoulder_injury"]),
  exercise("Crunch abdominal", "core"),
  exercise("Encogimientos abdominales", "core"),
  exercise("Crunch inverso", "core"),
  exercise("Abdominal bicicleta", "core"),
  { ...exercise("Caminata de isquiotibiales desde puente", "hamstrings", [], ["knee_injury"]), difficulty: "intermediate" },
];
const noEquipmentProfile = { ...base, daysPerWeek: 2, trainingPlace: "Casa", trainingEquipment: [] as ExerciseEquipment[] };
const limitedPullCatalog = [
  ...bodyweightCatalog,
  exercise("Remo a una mano con recipiente de agua y apoyo en el muslo", "lats", ["water_containers"]),
  exercise("Curl de bíceps a un brazo con recipiente de agua", "biceps", ["water_containers"]),
  exercise("Extensión de tríceps con botella de agua", "triceps", ["water_containers"]),
  exercise("Press de pecho en el suelo a un brazo con botella de agua", "pectorals", ["water_containers"]),
];
const limitedHomeCatalog = [
  ...bodyweightCatalog,
  exercise("Extensión de espalda tipo Superman", "lower_back"),
  exercise("Press de hombros a un brazo con botella de agua", "deltoids", ["water_containers"]),
  exercise("Extensión de tríceps con botella de agua", "triceps", ["water_containers"]),
  exercise("Press de pecho en el suelo a un brazo con botella de agua", "pectorals", ["water_containers"]),
];
const limitedHomePlan = generateInitialPlan({
  ...noEquipmentProfile, daysPerWeek: 6, sessionMinutes: 60,
}, limitedHomeCatalog, { allowAdaptation: true });
assert.equal(limitedHomePlan.days.length, 6);
const limitedHomeSignatures = limitedHomePlan.days.map((day) => day.exercises.map((item) => item.name).sort().join("|"));
assert.ok(limitedHomeSignatures.every((signature) => limitedHomeSignatures.filter((item) => item === signature).length < 3),
  JSON.stringify(limitedHomePlan.days));
assert.ok(limitedHomePlan.days.every((day) => day.exercises.length > 0 && day.exercises.every((item) =>
  item.sets >= 3 && item.sets <= 5 &&
  isPlanningExerciseCompatible(limitedHomeCatalog.find((entry) => entry.name === item.name)!, [], [], true))));
assert.ok(limitedHomePlan.days.flatMap((day) => day.exercises)
  .filter((item) => item.name === "Extensión de espalda tipo Superman").every((item) => item.sets <= 4));
assert.ok(limitedHomePlan.workoutAdaptations.some((item) => item.kind === "coverage" &&
  item.missingGroups.includes("espalda") && item.missingGroups.includes("isquiotibiales") &&
  item.missingGroups.includes("bíceps")));
const distinctPushupCatalog = [
  ...limitedPullCatalog.filter((item) => item.name !== "Press de pecho en el suelo a un brazo con botella de agua"),
  exercise("Flexiones", "pectorals", [], ["shoulder_injury"]),
];
const distinctPushupPlan = generateInitialPlan({
  ...noEquipmentProfile, daysPerWeek: 6, sessionMinutes: 60, workoutDistributionSix: "muscle_groups",
}, distinctPushupCatalog, { allowAdaptation: true });
assert.ok(!distinctPushupPlan.structure.startsWith("Rutina adaptada"), distinctPushupPlan.structure);
assert.ok(distinctPushupPlan.days.some((day) => {
  const keys = day.exercises.filter((item) => item.name.startsWith("Flexiones")).map((item) => twoDayVarietyKey(item.name));
  return keys.length >= 2 && new Set(keys).size === keys.length;
}), JSON.stringify(distinctPushupPlan.days));
const limitedPull = generateInitialPlan({
  ...noEquipmentProfile, experience: "Entre 1 y 3 años", daysPerWeek: 6, workoutDistributionSix: "push_pull_legs",
}, limitedPullCatalog, { allowAdaptation: true });
const pullDays = limitedPull.days.filter((day) => day.name.startsWith("Tracción"));
assert.equal(pullDays.length, 2);
assert.ok(pullDays.every((day) => day.exercises.filter((item) =>
  limitedPullCatalog.find((entry) => entry.name === item.name)?.primaryMuscle === "core").length <= 1),
JSON.stringify(pullDays));
assert.ok(pullDays.every((day) => day.exercises.some((item) => item.sets === 5)), JSON.stringify(pullDays));
assert.ok(limitedPull.workoutAdaptations.some((item) => item.kind === "review" &&
  item.reasons.some((reason) => reason.includes("cinco o más series"))));
const extraCurlCatalog = [
  ...limitedPullCatalog,
  exercise("Curl martillo con botella de agua", "biceps", ["water_containers"]),
];
const extraCurlPlan = generateInitialPlan({
  ...noEquipmentProfile, experience: "Entre 1 y 3 años", daysPerWeek: 6, workoutDistributionSix: "push_pull_legs",
}, extraCurlCatalog, { allowAdaptation: true });
const extraCurlDays = extraCurlPlan.days.filter((day) => day.name.startsWith("Tracción"));
assert.equal(extraCurlDays.length, 2);
assert.ok(extraCurlDays.every((day) =>
  day.exercises.some((item) => item.name === "Curl de bíceps a un brazo con recipiente de agua") &&
  day.exercises.some((item) => item.name === "Curl martillo con botella de agua") &&
  day.exercises.every((item) => item.sets <= 4)));
const waterInjuryCatalog = limitedPullCatalog.map((item) => ({
  ...item,
  restrictions: [...item.restrictions, ...(["quadriceps", "hamstrings"].includes(item.primaryMuscle ?? "") ? ["knee_injury"] : []),
    ...(item.primaryMuscle === "lats" ? ["back_injury"] : [])],
}));
const waterInjury = generateInitialPlan({
  ...noEquipmentProfile, experience: "Entre 1 y 3 años", daysPerWeek: 5, restrictions: ["knee_injury", "back_injury"],
}, waterInjuryCatalog, { allowAdaptation: true });
assert.match(waterInjury.structure, /^Rutina adaptada/);
assert.ok(waterInjury.days.every((day) => day.exercises.filter((item) =>
  waterInjuryCatalog.find((entry) => entry.name === item.name)?.primaryMuscle === "core").length <= 2),
JSON.stringify(waterInjury.days));
for (const group of ["biceps", "triceps"]) assert.ok(waterInjury.days.some((day) => day.exercises.some((item) =>
  waterInjuryCatalog.find((entry) => entry.name === item.name)?.primaryMuscle === group)));
const shoulderPriorityProfile = {
  ...noEquipmentProfile, daysPerWeek: 5, restrictions: ["shoulder_injury"], workoutDistributionFive: "muscle_groups" as const,
};
const shoulderWithoutPriority = generateInitialPlan(shoulderPriorityProfile, bodyweightCatalog, { allowAdaptation: true });
const shoulderWithLegPriority = generateInitialPlan({ ...shoulderPriorityProfile, priorities: ["piernas"] }, bodyweightCatalog, { allowAdaptation: true });
const quadricepsSets = (days: typeof shoulderWithLegPriority.days) => days.flatMap((day) => day.exercises)
  .filter((item) => bodyweightCatalog.find((exercise) => exercise.name === item.name)?.primaryMuscle === "quadriceps")
  .reduce((sum, item) => sum + item.sets, 0);
assert.ok(quadricepsSets(shoulderWithLegPriority.days) > quadricepsSets(shoulderWithoutPriority.days),
  JSON.stringify({ normal: shoulderWithoutPriority.days, priority: shoulderWithLegPriority.days }));
assert.ok(shoulderWithLegPriority.days.every((day) => day.exercises.every((item) => item.sets >= 3)),
  JSON.stringify(shoulderWithLegPriority.days));
assert.ok(shoulderWithLegPriority.days.every((day) => day.exercises.every((item) =>
  bodyweightCatalog.find((exercise) => exercise.name === item.name)?.primaryMuscle !== "deltoids")));
const injuredPriority = generateInitialPlan({ ...shoulderPriorityProfile, priorities: ["hombros"] }, bodyweightCatalog, { allowAdaptation: true });
assert.ok(injuredPriority.workoutAdaptations.some((item) => item.kind === "review" &&
  item.reasons.some((reason) => reason.includes("No se ha podido incluir trabajo directo de hombros"))));
for (const daysPerWeek of [5, 6]) for (const restrictions of [[], ["shoulder_injury"]]) {
  const profile = {
    ...noEquipmentProfile, daysPerWeek, restrictions,
    workoutDistributionFive: "muscle_groups" as const, workoutDistributionSix: "push_pull_legs" as const,
  };
  const plan = generateInitialPlan(profile, bodyweightCatalog, { allowAdaptation: true });
  assert.ok(plan.days.length > 0 && plan.days.length <= daysPerWeek);
  if (plan.structure.startsWith("Rutina adaptada")) for (const day of plan.days) {
    const keys = day.exercises.map((item) => twoDayVarietyKey(item.name));
    assert.equal(new Set(keys).size, keys.length, JSON.stringify({ daysPerWeek, restrictions, day }));
  }
  assert.ok(plan.days.every((day) => day.exercises.length >= 2 &&
    day.exercises.reduce((total, item) => total + item.sets, 0) >= 6));
  assert.ok(plan.days.every((day) => day.name.toLowerCase().includes("core") ||
    day.exercises.filter((item) => bodyweightCatalog.find((entry) => entry.name === item.name)?.primaryMuscle === "core").length <= 1),
  JSON.stringify({ daysPerWeek, restrictions, days: plan.days }));
  assert.ok(plan.days.every((day) => {
    const keys = day.exercises.map((item) => twoDayVarietyKey(item.name));
    return new Set(keys).size === keys.length;
  }), JSON.stringify({ daysPerWeek, restrictions, days: plan.days }));
  assert.ok(plan.days.every((day) =>
    day.exercises.filter((item) => ["Crunch abdominal", "Encogimientos abdominales"].includes(item.name)).length <= 1));
  assert.ok(plan.days.some((day) => day.exercises.some((item) => item.sets >= 3)));
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.restSeconds === 60)));
  if (restrictions.length) {
    assert.ok(plan.days.every((day) => day.exercises.every((item) =>
      !bodyweightCatalog.find((row) => row.name === item.name)?.restrictions.includes("shoulder_injury"))));
    assert.ok(plan.days.every((day) => day.exercises.every((item) => bodyweightCatalog.find((row) => row.name === item.name)?.primaryMuscle !== "deltoids")));
    assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("pueden implicar el hombro"))));
  }
  if (plan.days.length < daysPerWeek) {
    assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("solicitadas"))));
  }
  if (plan.days.some((day) => estimateStrengthSeconds(day.exercises) < 45 * 60 * 0.8)) {
    assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("por debajo del tiempo"))));
  }
}
const lossPlan = generateInitialPlan({ ...noEquipmentProfile, goal: "Perder grasa" }, bodyweightCatalog, { allowAdaptation: true });
assert.ok(lossPlan.days.flatMap((day) => day.exercises).some((item) => /crunch|abdominal bicicleta/i.test(item.name) && item.restSeconds === 45));
assert.ok(lossPlan.days.flatMap((day) => day.exercises).some((item) => mainMovement(item.name) !== null && item.restSeconds === 60));
assert.equal(estimateStrengthSeconds([{ name: "Remo a una mano", sets: 2, restSeconds: 60 }]) -
  estimateStrengthSeconds([{ name: "Remo bilateral", sets: 2, restSeconds: 60 }]), 90);
assert.equal(estimateStrengthSeconds([{ name: "Elevación lateral de pierna tumbado", sets: 2, restSeconds: 60 }]) -
  estimateStrengthSeconds([{ name: "Ejercicio bilateral", sets: 2, restSeconds: 60 }]), 90);
for (const experience of ["Nunca he entrenado", "Entre 1 y 3 años"]) {
  const profile = { ...noEquipmentProfile, experience };
  const plan = generateInitialPlan(profile, bodyweightCatalog, { allowAdaptation: true });
  assert.ok(plan.days.every((day) => day.exercises.length === 7 && day.exercises.every((item) => item.sets >= 3)), JSON.stringify(plan.days));
  const names = plan.days.flatMap((day) => day.exercises.map((item) => item.name));
  assert.equal(new Set(names).size, names.length);
  assert.equal(names.includes("Caminata de isquiotibiales desde puente"), experience === "Entre 1 y 3 años");
  assert.ok(plan.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
  assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" &&
    item.reasons.some((reason) => reason.includes("complementarios") && reason.includes("No sustituyen"))));
  assert.equal(plan.workoutAdaptations.filter((item) => "unfilled" in item).length, 2);
}
const restrictedSupplement = generateInitialPlan({ ...noEquipmentProfile, experience: "Entre 1 y 3 años", restrictions: ["knee_injury"] }, bodyweightCatalog, { allowAdaptation: true });
assert.ok(restrictedSupplement.days.every((day) => day.exercises.every((item) =>
  isPlanningExerciseCompatible(bodyweightCatalog.find((row) => row.name === item.name)!, ["knee_injury"], [], false))));
assert.ok(restrictedSupplement.days.every((day) => day.exercises.every((item) => item.name !== "Caminata de isquiotibiales desde puente")));
const limitedInjuryCatalog = [
  exercise("Elevación lateral de pierna tumbado", "glutes"),
  exercise("Flexiones de pecho", "pectorals"),
  exercise("Flexiones con manos abiertas", "pectorals"),
  exercise("Crunch abdominal", "core"),
  exercise("Plancha", "core"),
];
const limitedInjuryPlan = generateInitialPlan({
  ...noEquipmentProfile, daysPerWeek: 6, restrictions: ["knee_injury", "back_injury"],
}, limitedInjuryCatalog, { allowAdaptation: true });
assert.equal(limitedInjuryPlan.days.length, 6, "Las sesiones compatibles no deben perder días solo para llenar más tiempo.");
assert.ok(limitedInjuryPlan.days.every((day) => day.exercises.length >= 2 &&
  day.exercises.every((item) => item.sets >= 3 && item.sets <= 4 &&
    isPlanningExerciseCompatible(limitedInjuryCatalog.find((entry) => entry.name === item.name)!, ["knee_injury", "back_injury"], [], true))));
assert.ok(limitedInjuryPlan.workoutAdaptations.some((item) => item.kind === "review" &&
  item.reasons.some((reason) => reason.includes("sesiones consecutivas comparten músculos principales"))));
assert.ok(limitedInjuryPlan.days.some((day) => day.exercises.some((item) => item.name === "Elevación lateral de pierna tumbado")),
  JSON.stringify(limitedInjuryPlan.days));
assert.ok(limitedInjuryPlan.days.some((day) =>
  day.exercises.some((item) => item.name === "Flexiones de pecho") &&
  day.exercises.some((item) => item.name === "Flexiones con manos abiertas")), JSON.stringify(limitedInjuryPlan.days));
assert.ok(limitedInjuryPlan.days.every((day) =>
  day.exercises.filter((item) => limitedInjuryCatalog.find((entry) => entry.name === item.name)?.primaryMuscle === "core").length <= 1));
const reviewCatalog = ["quadriceps", "hamstrings", "glutes", "pectorals", "lats", "biceps"]
  .map((group) => exercise(`Revisión ${group}`, group));
const reviewExercise = (index: number) => ({ name: reviewCatalog[index].name, sets: 4, repetitions: "8-12", restSeconds: 60 });
const reviewProfile = { ...base, daysPerWeek: 2, sessionMinutes: 30, restrictions: ["shoulder_injury"] };
const reviewPlan = {
  days: [
    { name: "A", exercises: [reviewExercise(0), reviewExercise(1), reviewExercise(2)] },
    { name: "B", exercises: [reviewExercise(3), reviewExercise(4), reviewExercise(5)] },
  ],
  workoutAdaptations: [{ kind: "review" as const, reasons: ["La lesión requiere atención."] }],
};
assert.equal(canApplyWorkoutAdaptationAutomatically(reviewProfile, reviewCatalog, reviewPlan), true);
assert.equal(canApplyWorkoutAdaptationAutomatically(reviewProfile, reviewCatalog, {
  ...reviewPlan, workoutAdaptations: [...reviewPlan.workoutAdaptations, { kind: "coverage", missingGroups: ["tríceps"] }],
}), false);
assert.equal(canApplyWorkoutAdaptationAutomatically(reviewProfile, reviewCatalog, { ...reviewPlan, days: reviewPlan.days.slice(0, 1) }), false);
assert.equal(canApplyWorkoutAdaptationAutomatically(reviewProfile, reviewCatalog, { ...reviewPlan, days: [
  reviewPlan.days[0], { ...reviewPlan.days[1], exercises: [reviewExercise(0), reviewExercise(4), reviewExercise(5)] },
] }), false);
assert.equal(canApplyWorkoutAdaptationAutomatically({ ...reviewProfile, sessionMinutes: 60 }, reviewCatalog, reviewPlan), false);
const completeWithBack = [...bodyweightCatalog, exercise("Remo sentado con banda elástica", "lats", ["resistance_band"])];
const completeProfile = { ...noEquipmentProfile, trainingEquipment: ["resistance_band"] as ExerciseEquipment[] };
const completePlan = generateInitialPlan(completeProfile, completeWithBack, { allowAdaptation: true });
assert.deepEqual(completePlan, generateInitialPlan(completeProfile, completeWithBack.filter((item) =>
  item.name !== "Caminata de isquiotibiales desde puente"), { allowAdaptation: true }));
const threeDayCatalog = [...bodyweightCatalog, thighRow, standardRow,
  exercise("Press banca con mancuernas", "pectorals", ["dumbbell", "bench"]),
  exercise("Extensión de espalda tipo Superman", "lower_back", [], ["back_injury"]),
];
const threeDayHome = { ...dumbbellBeginner, daysPerWeek: 3, sessionMinutes: 45 };
const threeDayPlan = generateInitialPlan(threeDayHome, threeDayCatalog, { allowAdaptation: true });
assert.ok(threeDayPlan.days.every((day) => day.exercises.some((item) => item.name === thighRow.name)));
assert.ok(threeDayPlan.days.every((day) => day.exercises.every((item) => item.sets >= 3)));
assert.ok(threeDayPlan.days.every((day) => estimateStrengthSeconds(day.exercises) <= 45 * 60 * 1.1));
assert.ok(!threeDayPlan.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
const threeDayBench = generateInitialPlan({ ...threeDayHome, trainingEquipment: ["dumbbell", "bench"] }, threeDayCatalog, { allowAdaptation: true });
assert.ok(threeDayBench.days.every((day) => day.exercises.some((item) => item.name === "Press banca con mancuernas")));
const threeDayWithoutEquipment = generateInitialPlan({ ...threeDayHome, trainingEquipment: [] }, threeDayCatalog, { allowAdaptation: true });
assert.ok(threeDayWithoutEquipment.days.every((day) => day.exercises.some((item) => item.name === "Extensión de espalda tipo Superman")));
assert.ok(threeDayWithoutEquipment.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")));
assert.ok(threeDayWithoutEquipment.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("No sustituyen"))));
const threeDayRestricted = generateInitialPlan({ ...threeDayHome, restrictions: ["back_injury"] }, threeDayCatalog, { allowAdaptation: true });
assert.ok(threeDayRestricted.days.every((day) => day.exercises.every((item) => item.name !== thighRow.name && item.name !== "Extensión de espalda tipo Superman")));
const restrictedThighRow = { ...thighRow, restrictions: ["back_injury"] };
const restrictedWithRow = generateInitialPlan({ ...threeDayHome, restrictions: ["back_injury"] },
  [...threeDayCatalog.filter((item) => item.name !== thighRow.name), restrictedThighRow], { allowAdaptation: true });
assert.ok(restrictedWithRow.days.every((day) => day.exercises.every((item) => item.name !== thighRow.name)));
const gluteOnlyThreeDays = [
  ...threeDayCatalog.filter((item) => !["quadriceps", "glutes"].includes(item.primaryMuscle ?? "")),
  exercise("Zancada posterior con mancuerna", "glutes", ["dumbbell"]),
  exercise("Puente de glúteos con peso corporal", "glutes"),
];
const limitedVolume = generateInitialPlan(threeDayHome, gluteOnlyThreeDays, { allowAdaptation: true });
assert.ok(limitedVolume.days.flatMap((day) => day.exercises)
  .filter((item) => gluteOnlyThreeDays.find((row) => row.name === item.name)?.primaryMuscle === "glutes")
  .reduce((sum, item) => sum + item.sets, 0) > 8);
for (const restrictions of [["wrist_injury"], ["back_injury"]]) {
  const plan = generateInitialPlan({ ...expandedProfile, restrictions }, expandedCatalog, { allowAdaptation: true });
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.name !== "Remo renegado con mancuernas")));
}
const carry = exercise("Paseo del granjero con mancuernas", "core", ["dumbbell"]);
const timedCore = generateInitialPlan(expandedProfile, [...expandedCatalog.filter((item) => item.primaryMuscle !== "core"), carry], { allowAdaptation: true });
assert.ok(timedCore.days.every((day) => day.exercises.some((item) => item.name === carry.name && item.repetitions === "20-30 segundos")));
const variedCore = generateInitialPlan(expandedProfile, [
  ...expandedCatalog.filter((item) => item.primaryMuscle !== "core"), carry, exercise("Plancha abdominal", "core"),
], { allowAdaptation: true });
assert.deepEqual(new Set(variedCore.days.flatMap((day) => day.exercises.filter((item) => ["Plancha abdominal", carry.name].includes(item.name)).map((item) => item.name))),
  new Set(["Plancha abdominal", carry.name]));
const handsCore = generateInitialPlan({ ...expandedProfile, restrictions: ["wrist_injury"] }, [
  ...expandedCatalog.filter((item) => item.primaryMuscle !== "core"), exercise("Plancha con toque de hombro", "core"),
], { allowAdaptation: true });
assert.ok(handsCore.days.every((day) => day.exercises.every((item) => item.name !== "Plancha con toque de hombro")));
const sameRow = exercise("Remo a un brazo con mancuerna", "lats", ["dumbbell", "bench"]);
const aliasesPlan = generateInitialPlan(expandedProfile, [...expandedCatalog, standardRow, sameRow], { allowAdaptation: true });
assert.ok(aliasesPlan.workoutAdaptations.some((item) => item.kind === "review" &&
  item.reasons.some((reason) => reason.includes("Se repiten") && reason.includes("Remo con mancuerna"))));
const gluteCatalog = [
  exercise("Subida al cajón con mancuernas", "glutes", ["dumbbell", "step"]),
  exercise("Zancada posterior con mancuerna", "glutes", ["dumbbell"]),
  exercise("Sentadilla con peso corporal", "quadriceps"),
  exercise("Peso muerto con pesa rusa", "glutes", ["kettlebell"]),
  ...expandedCatalog.filter((item) => !["quadriceps", "hamstrings"].includes(item.primaryMuscle ?? "")),
];
const balanced = generateInitialPlan({
  ...expandedProfile, experience: "Nunca he entrenado", trainingEquipment: ["dumbbell", "step", "kettlebell"],
}, gluteCatalog, { allowAdaptation: true });
assert.ok(balanced.days.some((day) => day.exercises.some((item) => item.name === "Sentadilla con peso corporal")));
const otherDayNames = new Set([
  ...workoutTemplates.flatMap((template) => template.days),
  ...automaticFullBodySessions("Casa", "intermediate", 3),
  ...automaticFullBodySessions("Gimnasio", "intermediate", 3),
  ...workoutReplacementSessions("Casa", "intermediate"),
  ...workoutReplacementSessions("Gimnasio", "intermediate"),
].flatMap((day) => day.exercises.flatMap((item) => [item.name, ...(item.alternatives ?? [])])));
const newOnly = expandedCatalog.filter((item) => !otherDayNames.has(item.name));
assert.ok(newOnly.length > 0);
for (const daysPerWeek of [4, 5, 6]) {
  const profile = { ...weightedProfile, daysPerWeek };
  const baseline = generateInitialPlan(profile, weightedCatalog, { allowAdaptation: true });
  const expanded = generateInitialPlan(profile, [...weightedCatalog, ...newOnly], { allowAdaptation: true });
  if (!baseline.structure.startsWith("Rutina adaptada") && !expanded.structure.startsWith("Rutina adaptada")) {
    assert.equal(baseline.structure, expanded.structure);
    assert.ok(expanded.days.every((day) => estimateStrengthSeconds(day.exercises) <= profile.sessionMinutes * 60 * 1.1));
  } else {
    assert.ok(expanded.workoutAdaptations.some((item) => item.kind === "review"));
  }
}
const fourDayProfile = { ...normalProfile, experience: "Entre 1 y 3 años", daysPerWeek: 4 };
const fourthGroups = (priorities: string[]) => {
  const plan = generateInitialPlan({ ...fourDayProfile, priorities }, catalog, { allowAdaptation: true });
  return new Set(plan.days[3].exercises.map((item) => byName.get(item.name)?.primaryMuscle));
};
assert.deepEqual([...fourthGroups([])].sort(), ["biceps", "deltoids", "triceps"]);
assert.ok(fourthGroups(["pecho"]).has("pectorals"));
assert.deepEqual([...fourthGroups(["piernas"])].sort(), ["deltoids", "glutes", "hamstrings", "quadriceps"]);
const combinedPriorities = fourthGroups(["pecho", "piernas"]);
assert.ok(combinedPriorities.has("pectorals") && combinedPriorities.has("quadriceps") && combinedPriorities.has("hamstrings"));
const restrictedPriority = generateInitialPlan({ ...fourDayProfile, priorities: ["pecho"], restrictions: ["shoulder_injury"] }, catalog, { allowAdaptation: true });
assert.ok(restrictedPriority.days.every((day) => day.exercises.every((item) =>
  !byName.get(item.name)?.restrictions.includes("shoulder_injury"))));
assert.ok(restrictedPriority.workoutAdaptations.some((item) => item.kind === "review" &&
  item.reasons.some((reason) => reason.includes("No se ha podido incluir trabajo directo de pecho"))));
const priorityGroups: Record<string, [string, string][]> = {
  pecho: [["pectorals", "pecho"]], espalda: [["lats", "espalda"]], hombros: [["deltoids", "hombros"]],
  biceps: [["biceps", "bíceps"]], triceps: [["triceps", "tríceps"]],
  piernas: [["quadriceps", "cuádriceps"], ["hamstrings", "isquiotibiales"]],
  gluteos: [["glutes", "glúteos"]], core: [["core", "core"]],
};
const keys = Object.keys(priorityGroups);
const combinations = keys.flatMap((first, index) => [[first], ...keys.slice(index + 1).map((second) => [first, second])]);
for (const priorities of combinations) for (const changes of [
  {},
  { sessionMinutes: 15 },
  { trainingPlace: "Casa", trainingEquipment: [] },
  { restrictions: ["shoulder_injury"] },
]) {
  const plan = generateInitialPlan({ ...fourDayProfile, ...changes, priorities }, catalog, { allowAdaptation: true });
  const priorityDays = plan.structure.startsWith("Rutina adaptada") ? plan.days : [plan.days[3]];
  const fourth = new Set(priorityDays.flatMap((day) => day.exercises.map((item) => byName.get(item.name)?.primaryMuscle)));
  const reasons = plan.workoutAdaptations.flatMap((item) => item.kind === "review" ? item.reasons : []);
  for (const [group, label] of priorities.flatMap((value) => priorityGroups[value])) {
    assert.ok(fourth.has(group) || reasons.some((reason) => reason.includes("No se ha podido incluir trabajo directo de") && reason.includes(label)), `${priorities}: falta aviso de ${label}`);
  }
}
const withoutArms = generateInitialPlan(fourDayProfile, catalog.filter((item) => !["biceps", "triceps"].includes(item.primaryMuscle ?? "")), { allowAdaptation: true });
assert.ok(withoutArms.days.every((day) => !/bíceps|tríceps|brazos/i.test(day.name)));
assert.match(withoutArms.days[0].name, /pecho/i);
assert.deepEqual(priorityTagsFromLabels(["Bíceps", "Pecho"]), ["biceps", "pecho"]);
assert.deepEqual(priorityLabelsFromTags(["biceps", "triceps"]), ["Bíceps", "Tríceps"]);
assert.equal(togglePrioritySelection(["Pecho", "Espalda"], "Piernas"), null);
assert.deepEqual(togglePrioritySelection(["Pecho", "Espalda", "Bíceps", "Tríceps"], "Pecho"), ["Espalda", "Bíceps", "Tríceps"]);
assert.deepEqual(togglePrioritySelection(["Pecho", "Espalda", "Bíceps"], "Ninguna"), ["Ninguna"]);
const advancedTemplate = workoutTemplates.find((item) => item.id === "estudio-arazi-gimnasio-avanzado-4")!;
const advancedCatalog = [...catalog];
for (const name of new Set(advancedTemplate.days.flatMap((day) => day.exercises.map((item) => item.name)))) {
  if (!advancedCatalog.some((item) => item.name === name)) advancedCatalog.push(exercise(name, "quadriceps"));
}
const advancedProfile = {
  ...base, experience: "Entre 3 y 5 años", trainingContinuity: continuityOptions[0],
  trainingPlace: "Gimnasio", trainingEquipment: gym,
  daysPerWeek: 4, sessionMinutes: 60, priorities: ["pecho"],
};
const advanced = generateInitialPlan(advancedProfile, advancedCatalog, { allowAdaptation: true });
assert.notEqual(advanced.structure, advancedTemplate.name);
assert.ok(advanced.days.every((day) => day.exercises.every((item) => item.sets >= 3 && item.sets <= 4)));
assert.ok(advanced.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("base anterior"))));
assert.notEqual(generateInitialPlan({ ...advancedProfile, workoutDistributionFour: "muscle_groups" }, advancedCatalog, { allowAdaptation: true }).structure, advancedTemplate.name);
const fallbackProfiles = [
  { trainingContinuity: null }, { trainingContinuity: continuityOptions[1] }, { experience: "Entre 1 y 3 años" },
  { daysPerWeek: 2 }, { daysPerWeek: 3 }, { trainingPlace: "Casa" }, { trainingEquipment: [] },
  { restrictions: ["shoulder_injury"] }, { restrictionsKnown: false }, { sessionMinutesKnown: false },
  { sessionMinutes: advancedTemplate.minutes - 1 }, { goal: "Mejorar salud general" },
];
for (const changes of fallbackProfiles) {
  const plan = generateInitialPlan({ ...advancedProfile, ...changes }, advancedCatalog, { allowAdaptation: true });
  assert.notEqual(plan.structure, advancedTemplate.name, JSON.stringify(changes));
}
const missingAdvanced = generateInitialPlan(advancedProfile, advancedCatalog.filter((item) => item.name !== advancedTemplate.days[0].exercises[0].name), { allowAdaptation: true });
assert.notEqual(missingAdvanced.structure, advancedTemplate.name);
assert.ok(missingAdvanced.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("base anterior"))));
assert.equal(parsePlanningProfile({}).sessionMinutesKnown, false);
assert.equal(parsePlanningProfile({}).restrictionsKnown, false);
assert.equal(isPlanningExerciseCompatible(exercise("Press sin etiqueta", "pectorals"), ["shoulder_injury"], [], true), true);
assert.equal(isPlanningExerciseCompatible(exercise("Press etiquetado", "pectorals", [], ["shoulder_injury"]), ["shoulder_injury"], [], true), false);
assert.equal(isPlanningExerciseCompatible({ ...exercise("Ejercicio con hombro secundario", "glutes"), muscleGroups: ["glutes", "deltoids"] }, ["shoulder_injury"], [], true), true);
assert.equal(isPlanningExerciseCompatible(exercise("Plancha abdominal", "core"), ["shoulder_injury"], [], true), true);
assert.equal(isPlanningExerciseCompatible(exercise("Press de hombro", "deltoids"), ["shoulder_injury"], [], true), false);
assert.equal(isPlanningExerciseCompatible(exercise("Press con otra restricción", "pectorals", [], ["elbow_injury"]), ["shoulder_injury", "elbow_injury"], [], true), false);
assert.equal(isPlanningExerciseCompatible(exercise("Abducción en cuadrupedia", "glutes"), ["wrist_injury"], [], true), false);
assert.equal(mainMovement("Extensión de cuádriceps"), null);
assert.equal(mainMovement("Curl femoral"), null);
assert.equal(isTimedPrescription("Plancha abdominal", "8-12"), true);
assert.equal(displayPrescription("Plancha abdominal", "8-12"), "20-30 segundos");
console.log("Selector automático: plantillas, perfiles, material, lesiones, tiempo y prioridades correctos.");
