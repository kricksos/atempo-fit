import assert from "node:assert/strict";

import { generateInitialPlan, isPlanningExerciseCompatible, parsePlanningProfile, PlanningAvailabilityError } from "../src/features/planning/engine";
import { displayPrescription, isTimedPrescription, mainMovement } from "../src/features/planning/movement-patterns";
import { directSetBudget, estimateStrengthSeconds } from "../src/features/planning/workout-planner";
import { twoDayCandidateTier } from "../src/features/planning/two-day-candidates";
import type { PlanningCatalogExercise } from "../src/lib/exercise-catalog";
import { gymEquipmentPreset, type ExerciseEquipment } from "../src/lib/exercise-equipment";
import { automaticFullBodySessions, workoutReplacementSessions, workoutTemplates } from "../src/lib/workout-templates";
import { continuityOptions, techniqueOptions } from "../src/lib/training-experience";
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
  exercise("Ejercicio ajeno a las plantillas", "quadriceps"),
];
const base = {
  sex: "male" as const, age: 30, heightCm: 178, weightKg: 80, goal: "Ganar masa muscular",
  experience: "Nunca he entrenado", daysPerWeek: 3, sessionMinutes: 45, mealCount: 4, restrictions: [],
};
const home: ExerciseEquipment[] = ["resistance_band", "backpack", "dumbbell", "step", "kettlebell"];
const gym = gymEquipmentPreset();
const byName = new Map(catalog.map((item) => [item.name, item]));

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
      assert.match(plan.structure, new RegExp(template.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.equal(plan.days.length, daysPerWeek);
      if (daysPerWeek <= 3) assert.ok(plan.days.every((day) => day.name.startsWith("Cuerpo completo")));
      const direct = new Map<string, number>();
      for (const day of plan.days) {
        assert.ok(day.exercises.length);
        const minimumSeconds = estimateStrengthSeconds(day.exercises.map((item) => ({ ...item, sets: 2 })));
        assert.ok(estimateStrengthSeconds(day.exercises) <= (daysPerWeek === 2 ? Math.max(sessionMinutes * 60, minimumSeconds) : sessionMinutes * 60));
        assert.equal(new Set(day.exercises.map((item) => item.name)).size, day.exercises.length);
        for (const item of day.exercises) {
          const entry = byName.get(item.name);
          assert.ok(entry && (allowed.has(item.name) || (daysPerWeek === 2 && [0, 1, 2, 3, 4, 5, 6].some((slot) =>
            [0, 1].some((day) => twoDayCandidateTier(entry, slot, day) !== null)))) &&
            isPlanningExerciseCompatible(entry, [], equipment, level === "beginner"), item.name);
          if (daysPerWeek === 2) assert.ok(item.sets >= 2);
          direct.set(entry.primaryMuscle!, (direct.get(entry.primaryMuscle!) ?? 0) + item.sets);
          if (item.name === "Plancha abdominal") assert.equal(item.repetitions, "20-30 segundos");
        }
      }
      for (const [group, sets] of direct) assert.ok(sets <= directSetBudget(profile, group), `${group}: ${sets} series`);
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
    assert.equal(plan.days.length, daysPerWeek);
    assert.ok(plan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("profesional"))));
    for (const day of plan.days) {
      assert.ok(day.exercises.length && estimateStrengthSeconds(day.exercises) <= profile.sessionMinutes * 60);
      for (const item of day.exercises) {
        const row = byName.get(item.name);
        assert.ok(row && isPlanningExerciseCompatible(row, restrictions, gym, true), item.name);
      }
    }
  }
}
const shoulder = generateInitialPlan({ ...base, daysPerWeek: 4, trainingPlace: "Gimnasio", trainingEquipment: gym, restrictions: ["shoulder_injury"] }, catalog, { allowAdaptation: true });
assert.ok(shoulder.days.every((day) => day.name.startsWith("Piernas")));
const shoulderGroups = shoulder.days.map((day) => new Set(day.exercises.map((item) => byName.get(item.name)?.primaryMuscle)));
for (let index = 1; index < shoulderGroups.length; index++) {
  assert.ok([...shoulderGroups[index]].every((group) => !shoulderGroups[index - 1].has(group)), "Las sesiones alternativas deben evitar repetir músculos principales cuando sea posible.");
}
assert.ok(shoulder.workoutAdaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("pecho")));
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
assert.ok(minimumPlan.days.every((day) => day.exercises.length === 7 && day.exercises.every((item) => item.sets === 2) && estimateStrengthSeconds(day.exercises) > 30 * 60));
assert.ok(!minimumPlan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => /tiempo|duraci[oó]n/i.test(reason))));
const shorterPlan = generateInitialPlan({ ...weightedProfile, sessionMinutes: 45 }, weightedCatalog, { allowAdaptation: true });
const longerPlan = generateInitialPlan({ ...weightedProfile, sessionMinutes: 90 }, weightedCatalog, { allowAdaptation: true });
for (const plan of [shorterPlan, longerPlan]) {
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.sets >= 2)));
}
assert.ok(longerPlan.days.reduce((total, day) => total + day.exercises.reduce((sum, item) => sum + item.sets, 0), 0) >
  shorterPlan.days.reduce((total, day) => total + day.exercises.reduce((sum, item) => sum + item.sets, 0), 0));
for (const experience of ["Nunca he entrenado", "Entre 1 y 3 años"]) {
  const plan = generateInitialPlan({ ...weightedProfile, experience, sessionMinutes: 90 }, weightedCatalog, { allowAdaptation: true });
  assert.ok(plan.days.every((day) => day.exercises.every((item) => item.sets <= (experience === "Nunca he entrenado" ? 3 : 4))));
}
const unavailablePress = generateInitialPlan(weightedProfile, weightedCatalog.filter((item) => item.name !== "Press banca con mancuernas"), { allowAdaptation: true });
assert.ok(unavailablePress.days.every((day) => day.exercises.some((item) => item.name === "Flexiones en pared")));
const shoulderPlan = generateInitialPlan({ ...weightedProfile, daysPerWeek: 4 }, weightedCatalog, { allowAdaptation: true });
assert.ok(shoulderPlan.days.find((day) => day.name === "Hombros y brazos")?.exercises.some((item) => item.name === "Press de hombros con mancuernas"));
assert.ok(shoulderPlan.days.find((day) => day.name === "Pecho y tríceps")?.exercises.some((item) => item.name === "Press banca con mancuernas"));
const noBenchPlan = generateInitialPlan({ ...weightedProfile, daysPerWeek: 4, trainingEquipment: ["dumbbell", "backpack", "resistance_band", "kettlebell", "step"] }, weightedCatalog, { allowAdaptation: true });
assert.ok(noBenchPlan.days.find((day) => day.name === "Hombros y brazos")?.exercises.some((item) => item.name === "Press de hombros con banda elástica"));
const restrictedWeightedPlan = generateInitialPlan({ ...weightedProfile, restrictions: ["back_injury"] }, weightedCatalog, { allowAdaptation: true });
assert.ok(restrictedWeightedPlan.days.every((day) => day.exercises.every((item) => item.name !== "Remo con mancuerna")));
const restrictedPressPlan = generateInitialPlan({ ...weightedProfile, restrictions: ["shoulder_injury"] }, weightedCatalog, { allowAdaptation: true });
assert.ok(restrictedPressPlan.days.every((day) => day.exercises.every((item) => !["Press banca con mancuernas", "Press inclinado con mancuernas"].includes(item.name))));

assert.throws(() => generateInitialPlan({ ...base, trainingPlace: "Casa" }, catalog), PlanningAvailabilityError);
assert.throws(() => generateInitialPlan({ ...base, trainingPlace: "Casa", trainingEquipment: [] }, [catalog[1]], { allowAdaptation: true }), PlanningAvailabilityError);
assert.throws(() => generateInitialPlan({ ...base, trainingPlace: "Casa", trainingEquipment: [], restrictions: ["unknown_injury"] }, catalog, { allowAdaptation: true }), PlanningAvailabilityError);

const normalProfile = { ...base, daysPerWeek: 2, trainingPlace: "Gimnasio", trainingEquipment: gym, sessionMinutes: 60 };
const normal = generateInitialPlan(normalProfile, catalog, { allowAdaptation: true });
const parsedTraining = parsePlanningProfile({ experience: "Más de 5 años", training_continuity: continuityOptions[1], training_technique: techniqueOptions[0] });
assert.equal(parsedTraining.trainingContinuity, continuityOptions[1]);
assert.equal(parsedTraining.trainingTechnique, techniqueOptions[0]);
const experienced = { ...normalProfile, experience: "Más de 5 años" };
const legacyPlan = generateInitialPlan(experienced, catalog, { allowAdaptation: true });
const returningPlan = generateInitialPlan({ ...experienced, trainingContinuity: continuityOptions[1], trainingTechnique: techniqueOptions[0] }, catalog, { allowAdaptation: true });
const needsHelpPlan = generateInitialPlan({ ...experienced, trainingContinuity: continuityOptions[0], trainingTechnique: techniqueOptions[1] }, catalog, { allowAdaptation: true });
assert.equal(directSetBudget(experienced, "pectorals"), 8);
assert.equal(directSetBudget({ ...experienced, trainingContinuity: continuityOptions[1] }, "pectorals"), 6);
assert.notDeepEqual(returningPlan.days, legacyPlan.days);
assert.deepEqual(returningPlan.days, needsHelpPlan.days);
assert.ok(returningPlan.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("continuidad"))));
const foodChanged = generateInitialPlan({ ...normalProfile, age: 45, weightKg: 90, mealCount: 5 }, catalog, { allowAdaptation: true });
assert.deepEqual(normal.days, foodChanged.days);
for (const daysPerWeek of [2, 3]) {
  const profile = { ...normalProfile, daysPerWeek };
  const baseline = generateInitialPlan(profile, catalog, { allowAdaptation: true });
  for (const priorities of [["pecho"], ["hombros"], ["piernas", "biceps"]]) {
    const priority = generateInitialPlan({ ...profile, priorities }, catalog, { allowAdaptation: true });
    assert.deepEqual(priority, baseline, `Las prioridades no deben cambiar la rutina de ${daysPerWeek} días`);
  }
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
  assert.equal(new Set(names).size, names.length, `Hay alternativas suficientes para evitar repeticiones en ${daysPerWeek} días: ${names.filter((name, index) => names.indexOf(name) !== index).join(", ")}`);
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
for (const restrictions of [["wrist_injury"], ["back_injury"], ["shoulder_injury"]]) {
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
assert.ok(balanced.days.flatMap((day) => day.exercises).filter((item) => gluteCatalog.find((row) => row.name === item.name)?.primaryMuscle === "glutes")
  .reduce((sum, item) => sum + item.sets, 0) <= 6);
const otherDayNames = new Set([
  ...workoutTemplates.flatMap((template) => template.days),
  ...automaticFullBodySessions("Casa", "intermediate", 3),
  ...automaticFullBodySessions("Gimnasio", "intermediate", 3),
  ...workoutReplacementSessions("Casa", "intermediate"),
  ...workoutReplacementSessions("Gimnasio", "intermediate"),
].flatMap((day) => day.exercises.flatMap((item) => [item.name, ...(item.alternatives ?? [])])));
const newOnly = expandedCatalog.filter((item) => !otherDayNames.has(item.name));
assert.ok(newOnly.length > 0);
for (const daysPerWeek of [3, 4, 5, 6]) {
  const profile = { ...weightedProfile, daysPerWeek };
  assert.deepEqual(generateInitialPlan(profile, weightedCatalog, { allowAdaptation: true }),
    generateInitialPlan(profile, [...weightedCatalog, ...newOnly], { allowAdaptation: true }));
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
assert.ok(restrictedPriority.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("No se ha podido incluir trabajo directo de pecho"))));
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
  const fourth = new Set(plan.days[3].exercises.map((item) => byName.get(item.name)?.primaryMuscle));
  const reasons = plan.workoutAdaptations.flatMap((item) => item.kind === "review" ? item.reasons : []);
  for (const [group, label] of priorities.flatMap((value) => priorityGroups[value])) {
    assert.ok(fourth.has(group) || reasons.some((reason) => reason.includes("No se ha podido incluir trabajo directo de") && reason.includes(label)), `${priorities}: falta aviso de ${label}`);
  }
}
const withoutArms = generateInitialPlan(fourDayProfile, catalog.filter((item) => !["biceps", "triceps"].includes(item.primaryMuscle ?? "")), { allowAdaptation: true });
assert.ok(withoutArms.days.every((day) => !/bíceps|tríceps|brazos/i.test(day.name)));
assert.equal(withoutArms.days[0].name, "Pecho · core");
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
  trainingTechnique: techniqueOptions[0], trainingPlace: "Gimnasio", trainingEquipment: gym,
  daysPerWeek: 4, sessionMinutes: 60, priorities: ["pecho"],
};
const advanced = generateInitialPlan(advancedProfile, advancedCatalog, { allowAdaptation: true });
assert.deepEqual(advanced.days, advancedTemplate.days.map((day) => ({
  name: day.name,
  exercises: day.exercises.map(({ name, sets, repetitions, restSeconds }) => ({ name, sets, repetitions, restSeconds })),
})));
assert.ok(advanced.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("10.7717/peerj.10537"))));
assert.ok(advanced.workoutAdaptations.some((item) => item.kind === "review" && item.reasons.some((reason) => reason.includes("prioridades musculares no modifican"))));
const fallbackProfiles = [
  { trainingContinuity: null }, { trainingTechnique: techniqueOptions[1] }, { experience: "Entre 1 y 3 años" },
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
assert.equal(isPlanningExerciseCompatible(exercise("Press sin etiqueta", "pectorals"), ["shoulder_injury"], [], true), false);
assert.equal(isPlanningExerciseCompatible({ ...exercise("Ejercicio con hombro secundario", "glutes"), muscleGroups: ["glutes", "deltoids"] }, ["shoulder_injury"], [], true), false);
assert.equal(isPlanningExerciseCompatible(exercise("Plancha abdominal", "core"), ["shoulder_injury"], [], true), false);
assert.equal(isPlanningExerciseCompatible(exercise("Abducción en cuadrupedia", "glutes"), ["wrist_injury"], [], true), false);
assert.equal(mainMovement("Extensión de cuádriceps"), null);
assert.equal(mainMovement("Curl femoral"), null);
assert.equal(isTimedPrescription("Plancha abdominal", "8-12"), true);
assert.equal(displayPrescription("Plancha abdominal", "8-12"), "20-30 segundos");
console.log("Selector automático: plantillas, perfiles, material, lesiones, tiempo y prioridades correctos.");
