import type { PlanningCatalogExercise } from "@/lib/exercise-catalog";
import { normalizeSummaryMuscle } from "@/lib/exercise-muscles";
import { injuryLabelsFromRestrictions } from "@/lib/injuries";
import { normalizeTrainingPlace } from "@/lib/training-place";
import { advancedTrainingReadiness, continuityOptions, experienceOptions, techniqueOptions } from "@/lib/training-experience";
import { automaticFourDaySessions, automaticFullBodySessions, workoutReplacementSessions, workoutTemplates, type TemplateDay, type TemplateExercise, type WorkoutTemplate } from "@/lib/workout-templates";
import type { GeneratedPlan, PlanningProfile, WorkoutAdaptation } from "./engine";
import { mainMovement } from "./movement-patterns";
import { estimateStrengthSeconds } from "./strength-estimate";
import { isPlanningExerciseCompatible, PlanningAvailabilityError } from "./workout-compatibility";
import { twoDayCandidateTier, twoDayTimedCore, twoDayVarietyKey } from "./two-day-candidates";

export { estimateStrengthSeconds } from "./strength-estimate";

type PlanDay = GeneratedPlan["days"][number];
type PlanExercise = PlanDay["exercises"][number];
type ResolvedExercise = { exercise: PlanningCatalogExercise; prescription: TemplateExercise };
type CandidateSlot = { slot: number; day: number };
type ResolvedSession = {
  source: TemplateDay;
  exercises: ResolvedExercise[];
  missing: string[];
  injured: string[];
  groups: Set<string>;
};

const shortSessionThreshold = 0.8;
const sessionTimeAllowance = 1.1;

function hasExternalResistance(exercise: PlanningCatalogExercise) {
  return exercise.equipment.some((item) =>
    ["dumbbell", "kettlebell", "resistance_band", "backpack", "water_containers", "barbell", "straight_bar", "ez_bar", "machine", "cable_machine", "smith_machine"].includes(item) ||
    item.endsWith("_machine"));
}

function automaticRestSeconds(profile: PlanningProfile, exercise: PlanningCatalogExercise) {
  return profile.goal.includes("Perder") && /crunch|abdominal bicicleta|gemelos/i.test(exercise.name) ? 45 : 60;
}

function usefulAddition(current: number, next: number, requested: number, sameGroup: number, beginner: boolean, priority: boolean) {
  const improvement = Math.abs(current - requested) - Math.abs(next - requested);
  const repetitionCost = Math.max(0, sameGroup - 1) * (beginner ? 6 : 3) * 60;
  return improvement >= Math.max(0, repetitionCost - (priority ? 180 : 0));
}

function isPushupVariation(name: string) {
  return /^flexiones(?:$|\s)/i.test(name);
}

function exerciseFamily(name: string, group: string) {
  const normalized = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (isPushupVariation(name)) return "flexiones";
  if (/\bsentadilla\b/.test(normalized)) return "sentadilla";
  if (/zancada lateral/.test(normalized)) return "zancada-lateral";
  if (/\bzancada/.test(normalized)) return "zancada";
  if (/subida (?:al|a un) (?:cajon|escalon)/.test(normalized)) return "subida";
  if (/peso muerto|bisagra de cadera|buenos dias/.test(normalized)) return "bisagra";
  if (/puente de gluteos|hip thrust|empuje de cadera/.test(normalized)) return "puente";
  if (/gemelos/.test(normalized)) return "gemelos";
  if (/jalon al pecho/.test(normalized)) return "jalon";
  if (/curl femoral/.test(normalized)) return "curl-femoral";
  if (group === "biceps" && /curl/.test(normalized)) return "curl-biceps";
  return null;
}

const groupLabels: Record<string, string> = {
  quadriceps: "cuádriceps", pectorals: "pecho", lats: "espalda", hamstrings: "isquiotibiales",
  core: "core", biceps: "bíceps", triceps: "tríceps", deltoids: "hombros",
  glutes: "glúteos", calves: "gemelos", lower_back: "zona lumbar",
};

export function priorityMuscles(profile: Pick<PlanningProfile, "priorities">) {
  return new Set((profile.priorities ?? []).flatMap((value) =>
    value === "piernas" ? ["quadriceps", "hamstrings"] : [normalizeSummaryMuscle(value)]));
}

function orderAutomaticSessions(days: PlanDay[], catalog: PlanningCatalogExercise[], profile: PlanningProfile): PlanDay[] {
  const byName = new Map(catalog.map((exercise) => [exercise.name, exercise]));
  const priorities = priorityMuscles(profile);
  const largeGroups = new Set(["quadriceps", "hamstrings", "glutes", "pectorals", "lats", "lower_back", "adductors"]);
  return days.map((day) => ({
    ...day,
    exercises: day.exercises.map((exercise, index) => {
      const muscle = byName.get(exercise.name)?.primaryMuscle;
      const group = muscle ? normalizeSummaryMuscle(muscle) : "";
      const shoulderPress = group === "deltoids" && /^(?:press|flexiones en pica)\b/i.test(exercise.name);
      const tier = group === "core" ? 3 : mainMovement(exercise.name) || shoulderPress ? 0 : largeGroups.has(group) ? 1 : 2;
      return { exercise, index, tier, priority: priorities.has(group) };
    }).sort((a, b) => a.tier - b.tier || Number(b.priority) - Number(a.priority) || a.index - b.index)
      .map(({ exercise }) => exercise),
  }));
}

function usesBeginnerBase(profile: Pick<PlanningProfile, "experience" | "trainingContinuity" | "trainingTechnique">) {
  return profile.experience.includes("Nunca") || profile.experience.includes("Menos") ||
    profile.trainingContinuity === continuityOptions[1] || profile.trainingTechnique === techniqueOptions[1];
}

export function workoutLoadAndDurationReviews(profile: PlanningProfile, catalog: PlanningCatalogExercise[], days: PlanDay[]) {
  const reasons: string[] = [];
  const minutes = profile.sessionMinutes || 60;
  if (days.some((day) => day.exercises.some((exercise) => exercise.sets >= 5))) {
    reasons.push("Algún ejercicio tiene cinco o más series. Revisa la carga y la recuperación antes de entrenar; la adecuación individual no se ha evaluado.");
  }
  for (const [index, day] of days.entries()) {
    const seconds = estimateStrengthSeconds(day.exercises);
    if (seconds > minutes * 60) {
      reasons.push(`La sesión ${index + 1} se estima en ${Math.ceil(seconds / 60)} minutos de fuerza frente a los ${minutes} indicados. El tiempo es aproximado y el cardio es adicional.`);
    }
    const sets = day.exercises.reduce((total, exercise) => total + exercise.sets, 0);
    if (sets > (usesBeginnerBase(profile) ? 18 : 24)) {
      reasons.push(`La sesión ${index + 1} contiene ${sets} series. Es una señal orientativa para revisar la carga y la recuperación, no un límite clínico; consulta a un profesional si tienes dudas.`);
    }
  }
  const byName = new Map(catalog.map((exercise) => [exercise.name, exercise]));
  const weeklySets = new Map<string, number>();
  for (const day of days) for (const exercise of day.exercises) {
    const entry = byName.get(exercise.name);
    if (!entry) throw new PlanningAvailabilityError(`No se puede comprobar el ejercicio ${exercise.name} en el catálogo.`);
    if (!entry.primaryMuscle) continue;
    const group = normalizeSummaryMuscle(entry.primaryMuscle);
    weeklySets.set(group, (weeklySets.get(group) ?? 0) + exercise.sets);
  }
  const reviewLevel = usesBeginnerBase(profile) ? 12 : 20;
  const highVolume = [...weeklySets].filter(([, sets]) => sets > reviewLevel)
    .map(([group, sets]) => `${groupLabels[group] ?? group}: ${sets}`);
  if (highVolume.length) {
    reasons.push(`Revisa el volumen semanal de series directas (${highVolume.join(", ")}). Esta señal es orientativa, no un límite clínico; también hay trabajo indirecto y la recuperación individual no se ha evaluado. Consulta a un profesional si tienes dudas.`);
  }
  return reasons;
}

export function workoutRecoveryReviews(catalog: PlanningCatalogExercise[], days: PlanDay[]) {
  const byName = new Map(catalog.map((exercise) => [exercise.name, exercise]));
  const entries = days.map((day) => day.exercises.map((exercise) => {
    const entry = byName.get(exercise.name);
    if (!entry) throw new PlanningAvailabilityError(`No se puede comprobar el ejercicio ${exercise.name} en el catálogo.`);
    return entry;
  }));
  const groups = entries.map((day) => new Set(day.flatMap((entry) =>
    entry.primaryMuscle ? [normalizeSummaryMuscle(entry.primaryMuscle)] : [])));
  const families = entries.map((day) => new Set(day.flatMap((entry) => {
    const family = exerciseFamily(entry.name, entry.primaryMuscle ? normalizeSummaryMuscle(entry.primaryMuscle) : "");
    return family ? [family] : [];
  })));
  const reasons: string[] = [];
  if (groups.some((day, index) => index > 0 && overlap(day, groups[index - 1]) > 0)) {
    reasons.push("Algunas sesiones consecutivas comparten músculos principales. Deja descanso suficiente y revisa la distribución con un profesional.");
  }
  if (groups.length > 1 && overlap(groups[0], groups[groups.length - 1]) > 0) {
    reasons.push("La última sesión y la primera del siguiente ciclo comparten músculos principales. Deja descanso suficiente entre ellas.");
  }
  if (families.some((day, index) => index > 0 && overlap(day, families[index - 1]) > 0) ||
      (families.length > 1 && overlap(families[0], families[families.length - 1]) > 0)) {
    reasons.push("Se repiten patrones de movimiento entre sesiones próximas. Revisa la carga y el descanso con un profesional.");
  }
  return reasons;
}

export function canApplyWorkoutAdaptationAutomatically(
  profile: PlanningProfile,
  catalog: PlanningCatalogExercise[],
  plan: Pick<GeneratedPlan, "days" | "workoutAdaptations">,
  hadRestrictions = false,
) {
  return Boolean(profile.restrictions?.length || hadRestrictions) &&
    plan.days.length === profile.daysPerWeek &&
    plan.workoutAdaptations.every((item) => item.kind === "review") &&
    !plan.days.some((day) => day.exercises.length < 2 ||
      estimateStrengthSeconds(day.exercises) < (profile.sessionMinutes || 60) * 60 * shortSessionThreshold) &&
    !workoutRecoveryReviews(catalog, plan.days).length &&
    !workoutLoadAndDurationReviews(profile, catalog, plan.days).length;
}

function resolveSession(
  day: TemplateDay,
  catalog: Map<string, PlanningCatalogExercise>,
  profile: PlanningProfile,
  beginner: boolean,
  assignments?: Map<number, PlanningCatalogExercise>,
  fullBodyCandidates?: PlanningCatalogExercise[][],
  compatibility?: (exercise: PlanningCatalogExercise, slot: number, restrictions: string[]) => boolean,
  candidateSlots?: CandidateSlot[],
  avoidEquivalentExercises = false,
  timedCoreSlots?: Set<number>,
): ResolvedSession {
  const used = new Set<string>();
  const exercises: ResolvedExercise[] = [];
  const missing: string[] = [];
  const injured: string[] = [];
  const equipment = profile.trainingEquipment!;
  const restrictions = profile.restrictions ?? [];
  for (const [index, prescription] of day.exercises.entries()) {
    const candidates = fullBodyCandidates?.[index] ?? [prescription.name, ...(prescription.alternatives ?? [])]
      .map((name) => catalog.get(name))
      .filter((exercise): exercise is PlanningCatalogExercise => Boolean(exercise));
    const available = candidates.filter((exercise) => !used.has(avoidEquivalentExercises ? twoDayVarietyKey(exercise.name) : exercise.name));
    const chosen = assignments
      ? assignments.get(index)
      : available.find((exercise) => isPlanningExerciseCompatible(exercise, restrictions, equipment, beginner));
    if (chosen) {
      used.add(avoidEquivalentExercises ? twoDayVarietyKey(chosen.name) : chosen.name);
      exercises.push({
        exercise: chosen,
        prescription: (fullBodyCandidates && (candidateSlots?.[index]?.slot ?? index) === 6) || timedCoreSlots?.has(index)
          ? { ...prescription, repetitions: twoDayTimedCore(chosen.name) ? "20-30 segundos" : "8-12" }
          : prescription,
      });
    } else if (!prescription.optional) {
      const removedByRestriction = available.some((exercise) =>
        (compatibility ? compatibility(exercise, index, []) : isPlanningExerciseCompatible(exercise, [], equipment, beginner)) &&
        !(compatibility ? compatibility(exercise, index, restrictions) : isPlanningExerciseCompatible(exercise, restrictions, equipment, beginner)));
      (removedByRestriction ? injured : missing).push(prescription.name);
    }
  }
  return {
    source: day, exercises, missing, injured,
    groups: new Set(exercises.flatMap(({ exercise, prescription }) =>
      !prescription.optional && exercise.primaryMuscle ? [normalizeSummaryMuscle(exercise.primaryMuscle)] : [])),
  };
}

function fullBodySlotCompatible(
  exercise: PlanningCatalogExercise,
  slot: number,
  restrictions: string[],
  profile: PlanningProfile,
  beginner: boolean,
) {
  return isPlanningExerciseCompatible(exercise, restrictions, profile.trainingEquipment!, beginner) &&
    !(restrictions.some((restriction) => ["elbow_injury", "wrist_injury"].includes(restriction)) &&
      ((slot === 2 || slot === 3) || (slot === 6 && exercise.name.startsWith("Plancha"))));
}

export function fullBodyCandidateTier(exercise: PlanningCatalogExercise, slot: number, day: number, count: number) {
  if (count === 3 && slot === 5 && day === 2) {
    return exercise.primaryMuscle && normalizeSummaryMuscle(exercise.primaryMuscle) === "calves" ? 0 : null;
  }
  if (count === 4 && slot === 5) return twoDayCandidateTier(exercise, slot, day % 2);
  return twoDayCandidateTier(exercise, slot, day);
}

function fullBodyVarietyKey(name: string, count: number) {
  if (count >= 3 && name === "Sentadilla goblet") return "Sentadilla goblet con mancuerna";
  if (count >= 3 && name === "Elevaciones laterales") return "Elevaciones laterales con mancuernas";
  return twoDayVarietyKey(name);
}

function resolveFullBodySessions(
  days: TemplateDay[],
  catalog: Map<string, PlanningCatalogExercise>,
  profile: PlanningProfile,
  beginner: boolean,
  candidateSlots?: CandidateSlot[][],
): ResolvedSession[] {
  const compatible = (exercise: PlanningCatalogExercise, slot: number, restrictions: string[]) =>
    fullBodySlotCompatible(exercise, slot, restrictions, profile, beginner);
  const slots = days.flatMap((day, dayIndex) => day.exercises.map((prescription, index) => {
    const category = candidateSlots?.[dayIndex]?.[index] ?? { slot: index, day: dayIndex };
    const tier = (exercise: PlanningCatalogExercise) => fullBodyCandidateTier(exercise, category.slot, category.day, days.length);
    const templateCandidates = [prescription.name, ...(prescription.alternatives ?? [])]
      .map((name) => catalog.get(name))
      .filter((exercise): exercise is PlanningCatalogExercise => Boolean(exercise));
    const allCandidates = [...new Map([...templateCandidates, ...catalog.values()]
      .filter((exercise) => tier(exercise) !== null)
      .map((exercise) => [exercise.name, exercise])).values()];
    const candidates = allCandidates.filter((exercise) => compatible(exercise, category.slot, profile.restrictions ?? []));
    const bestTier = candidates.length
      ? Math.min(...candidates.map((exercise) => tier(exercise)!))
      : 0;
    const ranked = candidates.filter((exercise) => tier(exercise) === bestTier);
    const preferred = ranked.filter((exercise) => !prescription.fallbackOnlyAlternatives?.includes(exercise.name));
    const suitable = preferred.length ? preferred : ranked;
    const loaded = category.slot !== 6 ? suitable.filter(hasExternalResistance) : [];
    return { dayIndex, index, category, prescription, allCandidates, candidates: loaded.length ? loaded : suitable };
  }));
  const assignments = days.map(() => new Map<number, PlanningCatalogExercise>());
  const usedByDay = days.map(() => new Set<string>());
  const usedInWeek = new Set<string>();
  const varietyKey = (name: string) => fullBodyVarietyKey(name, days.length);
  for (const optional of [false, true]) {
    const group = slots.filter((entry) => Boolean(entry.prescription.optional) === optional);
    const owner = new Map<string, number>();
    const matched = new Map<number, PlanningCatalogExercise>();
    const match = (index: number, visited: Set<string>): boolean => {
      for (const exercise of group[index].candidates) {
        const key = varietyKey(exercise.name);
        if (usedInWeek.has(key) || usedByDay[group[index].dayIndex].has(key) || visited.has(key)) continue;
        visited.add(key);
        const previous = owner.get(key);
        if (previous === undefined || match(previous, visited)) {
          owner.set(key, index);
          matched.set(index, exercise);
          return true;
        }
      }
      return false;
    };
    group.forEach((_, index) => match(index, new Set()));
    for (const [index, exercise] of matched) {
      const entry = group[index];
      assignments[entry.dayIndex].set(entry.index, exercise);
      usedByDay[entry.dayIndex].add(varietyKey(exercise.name));
      usedInWeek.add(varietyKey(exercise.name));
    }
    for (const entry of group) {
      if (assignments[entry.dayIndex].has(entry.index)) continue;
      const exercise = entry.candidates.find((candidate) => !usedByDay[entry.dayIndex].has(varietyKey(candidate.name)));
      if (!exercise) continue;
      assignments[entry.dayIndex].set(entry.index, exercise);
      usedByDay[entry.dayIndex].add(varietyKey(exercise.name));
      usedInWeek.add(varietyKey(exercise.name));
    }
  }
  return days.map((day, index) => {
    return resolveSession(day, catalog, profile, beginner, assignments[index],
      slots.filter((entry) => entry.dayIndex === index).map((entry) => entry.allCandidates),
      (exercise, slot, restrictions) => compatible(exercise, candidateSlots?.[index]?.[slot]?.slot ?? slot, restrictions),
      candidateSlots?.[index]);
  });
}

function threeDaySplit(place: WorkoutTemplate["place"], level: WorkoutTemplate["level"]) {
  const [a, b, c] = automaticFullBodySessions(place, level, 3);
  const days: TemplateDay[] = [
    { name: "Torso A", requiredMovements: ["push", "pull"], exercises: [a.exercises[2], a.exercises[3], a.exercises[4], a.exercises[5], a.exercises[6]] },
    { name: "Piernas", requiredMovements: ["knee", "hip"], exercises: [b.exercises[0], b.exercises[1], a.exercises[0], a.exercises[1], c.exercises[5], b.exercises[6]] },
    { name: "Torso B", requiredMovements: ["push", "pull"], exercises: [b.exercises[2], b.exercises[3], b.exercises[4], b.exercises[5], c.exercises[6]] },
  ];
  const candidateSlots = [
    [2, 3, 4, 5, 6].map((slot) => ({ slot, day: 0 })),
    [0, 1, 0, 1, 5, 6].map((slot) => ({ slot, day: 2 })),
    [2, 3, 4, 5, 6].map((slot) => ({ slot, day: 1 })),
  ];
  return { days, candidateSlots };
}

function fiveDaySplit(place: WorkoutTemplate["place"], level: WorkoutTemplate["level"], distribution: "muscle_groups" | "upper_lower_push_pull", priorities: Set<string>) {
  const [fullA, fullB] = automaticFullBodySessions(place, level, 2);
  const [chest, legs, back, , , upper] = workoutReplacementSessions(place, level);
  const optional = (exercise: TemplateExercise): TemplateExercise => ({ ...exercise, optional: true });
  const legsA: TemplateDay = {
    name: "Piernas A · énfasis en cuádriceps", requiredMovements: ["knee", "hip"],
    exercises: [fullA.exercises[0], fullA.exercises[1], optional(fullB.exercises[0]), legs.exercises[3], legs.exercises[4]],
  };
  const legsB: TemplateDay = {
    name: "Piernas B · énfasis en parte posterior", requiredMovements: ["hip"],
    exercises: [
      fullB.exercises[1], optional(fullB.exercises[0]),
      { name: "Curl femoral tumbado en máquina", alternatives: ["Curl femoral sentado en máquina", "Curl femoral de pie en máquina", "Curl femoral", "Caminata de isquiotibiales desde puente"], sets: 2, repetitions: "8-12", restSeconds: 90, optional: true },
      legs.exercises[3], legs.exercises[4],
    ],
  };
  const upperPriorities = new Set([...priorities].filter((group) => !["quadriceps", "hamstrings", "glutes"].includes(group)));
  const fourth = automaticFourDaySessions(place, level, upperPriorities)[3];
  const push: TemplateDay = {
    name: "Empuje · pecho, hombros y tríceps", requiredMovements: ["push"], namedMuscles: ["pectorals", "deltoids", "triceps"],
    exercises: [fullA.exercises[2], fullA.exercises[4], chest.exercises[2], optional(chest.exercises[1]), chest.exercises[3]],
  };
  const pull: TemplateDay = { ...back, name: "Tracción · espalda y bíceps" };
  const days = distribution === "muscle_groups" ? [chest, legsA, back, fourth, legsB] : [upper, legsA, push, pull, legsB];
  const category = (slot: number, day = 0): CandidateSlot => ({ slot, day });
  const candidateSlots: Array<Array<CandidateSlot | null>> = distribution === "muscle_groups"
    ? [[category(2), category(2), category(5, 1), category(6)], [category(0), category(1), category(0), null, null],
      [category(3), category(3), category(5), category(6)], fourth.exercises.map(() => null),
      [category(1), category(0), null, null, null]]
    : [[category(3), category(2), category(5), category(5, 1)], [category(0), category(1), category(0), null, null],
      [category(2), category(4), category(5, 1), category(2), category(6)],
      [category(3), category(3), category(5), category(6)], [category(1), category(0), null, null, null]];
  return { days, candidateSlots };
}

function sixDaySplit(place: WorkoutTemplate["place"], level: WorkoutTemplate["level"], distribution: "muscle_groups" | "push_pull_legs", priorities: Set<string>) {
  const grouped = fiveDaySplit(place, level, "muscle_groups", priorities);
  const alternate = fiveDaySplit(place, level, "upper_lower_push_pull", priorities);
  if (distribution === "muscle_groups") {
    const shoulder = workoutReplacementSessions(place, level)[3];
    return {
      days: [grouped.days[0], grouped.days[1], alternate.days[0], shoulder, grouped.days[2], grouped.days[4]],
      candidateSlots: [grouped.candidateSlots[0], grouped.candidateSlots[1], alternate.candidateSlots[0],
        [{ slot: 4, day: 0 }, { slot: 4, day: 0 }, null, { slot: 6, day: 0 }],
        grouped.candidateSlots[2], grouped.candidateSlots[4]],
    };
  }
  const push = alternate.days[2];
  const pull = alternate.days[3];
  return {
    days: [{ ...push, name: "Empuje A · pecho, hombros y tríceps" }, { ...pull, name: "Tracción A · espalda y bíceps" }, alternate.days[1],
      { ...push, name: "Empuje B · pecho, hombros y tríceps" }, { ...pull, name: "Tracción B · espalda y bíceps" }, alternate.days[4]],
    candidateSlots: [alternate.candidateSlots[2], alternate.candidateSlots[3], alternate.candidateSlots[1],
      alternate.candidateSlots[2], alternate.candidateSlots[3], alternate.candidateSlots[4]],
  };
}

function resolveSplitSessions(days: TemplateDay[], slots: Array<Array<CandidateSlot | null>>, catalog: Map<string, PlanningCatalogExercise>, profile: PlanningProfile, beginner: boolean, priorityDayIndex?: number) {
  const usedInWeek = new Set<string>();
  return days.map((day, dayIndex) => {
    const timedCoreSlots = new Set<number>();
    const expanded: TemplateDay = {
      ...day,
      exercises: day.exercises.map((prescription, index) => {
        const listed = [prescription.name, ...(prescription.alternatives ?? [])];
        const firstListed = listed.map((name) => catalog.get(name)).find((exercise) => exercise?.primaryMuscle);
        const group = firstListed?.primaryMuscle ? normalizeSummaryMuscle(firstListed.primaryMuscle) : "";
        const priorityCategory: Record<string, CandidateSlot> = {
          pectorals: { slot: 2, day: 0 }, lats: { slot: 3, day: 0 }, deltoids: { slot: 4, day: 0 },
          biceps: { slot: 5, day: 0 }, triceps: { slot: 5, day: 1 }, core: { slot: 6, day: 0 },
        };
        const category = slots[dayIndex][index] ?? (dayIndex === priorityDayIndex ? priorityCategory[group] : undefined);
        if (category?.slot === 6) timedCoreSlots.add(index);
        const candidates = [...new Map([...listed.flatMap((name) => {
          const exercise = catalog.get(name);
          return exercise ? [exercise] : [];
        }), ...(category ? catalog.values() : [])].map((exercise) => [exercise.name, exercise])).values()]
          .filter((exercise) => !category || twoDayCandidateTier(exercise, category.slot, category.day) !== null)
          .sort((a, b) =>
            (category ? twoDayCandidateTier(a, category.slot, category.day)! - twoDayCandidateTier(b, category.slot, category.day)! : 0) ||
            Number(hasExternalResistance(b)) - Number(hasExternalResistance(a)) ||
            Number(usedInWeek.has(twoDayVarietyKey(a.name))) - Number(usedInWeek.has(twoDayVarietyKey(b.name))) ||
            (listed.indexOf(a.name) < 0 ? listed.length : listed.indexOf(a.name)) - (listed.indexOf(b.name) < 0 ? listed.length : listed.indexOf(b.name)));
        return { ...prescription, name: candidates[0]?.name ?? prescription.name, alternatives: candidates.slice(1).map((exercise) => exercise.name) };
      }),
    };
    const resolved = resolveSession(expanded, catalog, profile, beginner, undefined, undefined, undefined, undefined, true, timedCoreSlots);
    for (const { exercise } of resolved.exercises) usedInWeek.add(twoDayVarietyKey(exercise.name));
    return resolved;
  });
}

function overlap(a: Set<string>, b: Set<string>) {
  return [...a].filter((group) => b.has(group)).length;
}

function nameForGroups(groups: Set<string>) {
  const labels = [...groups].map((group) => groupLabels[group]).filter(Boolean);
  if (!labels.length) return "Sesión adaptada";
  return labels.map((label, index) => index ? label : label.charAt(0).toUpperCase() + label.slice(1)).join(" · ");
}

function adaptedName(session: ResolvedSession) {
  return session.injured.length ? nameForGroups(session.groups) : session.source.name;
}

function chooseSessions(base: ResolvedSession[], replacements: ResolvedSession[], restructure: boolean) {
  if (!restructure) return base;
  type Choice = { sessions: ResolvedSession[]; score: number };
  let choices: Choice[] = [{ sessions: [], score: 0 }];
  for (const original of base) {
    const usableOriginal = original.exercises.some((item) => !item.prescription.optional) && !original.injured.length;
    const candidates = usableOriginal ? [original, ...replacements.filter((item) => item.source.name !== original.source.name)] : replacements;
    if (!candidates.length) throw new PlanningAvailabilityError(`No hay una sesión alternativa compatible para ${original.source.name}. Revisa el material y consulta a un profesional si tienes lesiones.`);
    const next: Choice[] = [];
    for (const choice of choices) for (const candidate of candidates) {
      const previous = choice.sessions.at(-1);
      const repeats = choice.sessions.filter((session) => session.source.name === candidate.source.name).length;
      const score = choice.score + (previous ? overlap(previous.groups, candidate.groups) * 100 : 0) +
        (candidate === original ? 0 : 6 + [...original.groups].filter((group) => !candidate.groups.has(group)).length * 2) +
        candidate.missing.length * 20 + repeats * 3 + Math.max(0, 2 - candidate.exercises.length) * 3;
      next.push({ sessions: [...choice.sessions, candidate], score });
    }
    next.sort((a, b) => a.score - b.score);
    choices = next.slice(0, 100);
  }
  choices.sort((a, b) =>
    (a.score + overlap(a.sessions[0].groups, a.sessions.at(-1)!.groups) * 30) -
    (b.score + overlap(b.sessions[0].groups, b.sessions.at(-1)!.groups) * 30));
  return choices[0].sessions;
}

function rebuildMissingSessions(
  base: ResolvedSession[],
  catalog: PlanningCatalogExercise[],
  profile: PlanningProfile,
  beginner: boolean,
) {
  const sessions = base.map((session) => ({
    ...session, exercises: [...session.exercises], groups: new Set(session.groups),
  }));
  const uses = new Map<string, number>();
  const groupUses = new Map<string, number>();
  for (const session of sessions) for (const { exercise } of session.exercises) {
    const key = twoDayVarietyKey(exercise.name);
    uses.set(key, (uses.get(key) ?? 0) + 1);
    if (exercise.primaryMuscle) {
      const group = normalizeSummaryMuscle(exercise.primaryMuscle);
      groupUses.set(group, (groupUses.get(group) ?? 0) + 1);
    }
  }
  for (const [index, session] of sessions.entries()) {
    if (session.exercises.some((item) => !item.prescription.optional)) continue;
    const preferred = new Set((session.source.namedMuscles ?? []).map(normalizeSummaryMuscle));
    const neighbors = new Set([sessions[index - 1], sessions[index + 1]].flatMap((neighbor) =>
      neighbor?.exercises.flatMap(({ exercise }) => exercise.primaryMuscle
        ? [normalizeSummaryMuscle(exercise.primaryMuscle)] : []) ?? []));
    while (session.exercises.length < 3) {
      const usedToday = new Set(session.exercises.map(({ exercise }) => twoDayVarietyKey(exercise.name)));
      const groupsToday = new Set(session.exercises.flatMap(({ exercise }) => exercise.primaryMuscle
        ? [normalizeSummaryMuscle(exercise.primaryMuscle)] : []));
      const choices = catalog.flatMap((exercise) => {
        if (!exercise.primaryMuscle || usedToday.has(twoDayVarietyKey(exercise.name))) return [];
        const group = normalizeSummaryMuscle(exercise.primaryMuscle);
        if (!groupLabels[group] || (group === "core" && groupsToday.has("core"))) return [];
        const movement = mainMovement(exercise.name);
        const slot = movement === "push" ? 2 : movement === "pull" ? 3 : 6;
        if (!fullBodySlotCompatible(exercise, slot, profile.restrictions ?? [], profile, beginner)) return [];
        const prescription: TemplateExercise = {
          name: exercise.name, sets: 3, optional: true,
          repetitions: twoDayTimedCore(exercise.name) ? "20-30 segundos" : "8-12",
          restSeconds: automaticRestSeconds(profile, exercise),
        };
        const existing = session.exercises.map(({ exercise: entry, prescription: item }) => ({
          name: entry.name, sets: 3, repetitions: item.repetitions, restSeconds: automaticRestSeconds(profile, entry),
        }));
        if (estimateStrengthSeconds([...existing, prescription]) > (profile.sessionMinutes || 60) * 60 * sessionTimeAllowance) return [];
        return [{ exercise, prescription, group }];
      }).sort((a, b) =>
        Number(preferred.has(b.group)) - Number(preferred.has(a.group)) ||
        Number(neighbors.has(a.group)) - Number(neighbors.has(b.group)) ||
        Number(groupsToday.has(a.group)) - Number(groupsToday.has(b.group)) ||
        (groupUses.get(a.group) ?? 0) - (groupUses.get(b.group) ?? 0) ||
        (uses.get(twoDayVarietyKey(a.exercise.name)) ?? 0) - (uses.get(twoDayVarietyKey(b.exercise.name)) ?? 0) ||
        a.exercise.name.localeCompare(b.exercise.name));
      const choice = choices[0];
      if (!choice) break;
      session.exercises.push({ exercise: choice.exercise, prescription: choice.prescription });
      session.groups.add(choice.group);
      groupUses.set(choice.group, (groupUses.get(choice.group) ?? 0) + 1);
      const key = twoDayVarietyKey(choice.exercise.name);
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  return sessions;
}

function supplementIncompleteFullBodySessions(
  sessions: ResolvedSession[],
  catalog: PlanningCatalogExercise[],
  profile: PlanningProfile,
  beginner: boolean,
) {
  const counts = new Map<string, number>();
  const usedInWeek = new Set<string>();
  const varietyKey = (name: string) => fullBodyVarietyKey(name, sessions.length);
  let added = false;
  for (const session of sessions) for (const { exercise } of session.exercises) {
    if (exercise.primaryMuscle) {
      const group = normalizeSummaryMuscle(exercise.primaryMuscle);
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
    usedInWeek.add(varietyKey(exercise.name));
  }
  for (let round = 0; round < 7; round++) {
    for (const [dayIndex, session] of sessions.entries()) {
      if (!session.missing.length || session.exercises.length >= 7) continue;
      const usedToday = new Set(session.exercises.map(({ exercise }) => varietyKey(exercise.name)));
      const todayCounts = new Map<string, number>();
      for (const { exercise } of session.exercises) if (exercise.primaryMuscle) {
        const group = normalizeSummaryMuscle(exercise.primaryMuscle);
        todayCounts.set(group, (todayCounts.get(group) ?? 0) + 1);
      }
      const candidates = catalog.flatMap((exercise) => {
        if (!exercise.primaryMuscle || usedToday.has(varietyKey(exercise.name))) return [];
        const group = normalizeSummaryMuscle(exercise.primaryMuscle);
        const slot = [0, 1, 2, 4, 6].find((index) => twoDayCandidateTier(exercise, index, dayIndex) !== null);
        const hamstringWalkout = exercise.name === "Caminata de isquiotibiales desde puente" && group === "hamstrings";
        const backExtension = sessions.length === 3 && exercise.name === "Extensión de espalda tipo Superman" && group === "lower_back";
        if (slot === undefined && !hamstringWalkout && !backExtension) return [];
        const compatibleSlot = slot ?? 1;
        if (!fullBodySlotCompatible(exercise, compatibleSlot, profile.restrictions ?? [], profile, beginner)) return [];
        return [{ exercise, group, slot: compatibleSlot }];
      }).sort((a, b) =>
        Number(counts.has(a.group)) - Number(counts.has(b.group)) ||
        Number(usedInWeek.has(varietyKey(a.exercise.name))) - Number(usedInWeek.has(varietyKey(b.exercise.name))) ||
        (todayCounts.get(a.group) ?? 0) - (todayCounts.get(b.group) ?? 0) ||
        (twoDayCandidateTier(a.exercise, a.slot, dayIndex) ?? 0) - (twoDayCandidateTier(b.exercise, b.slot, dayIndex) ?? 0) ||
        Number(hasExternalResistance(b.exercise)) - Number(hasExternalResistance(a.exercise)));
      const choice = candidates[0];
      if (!choice) continue;
      session.exercises.push({
        exercise: choice.exercise,
        prescription: {
          name: choice.exercise.name, optional: true, sets: 3, restSeconds: 90,
          repetitions: choice.slot === 6 && twoDayTimedCore(choice.exercise.name) ? "20-30 segundos" : "8-12",
        },
      });
      added = true;
      counts.set(choice.group, (counts.get(choice.group) ?? 0) + 1);
      usedInWeek.add(varietyKey(choice.exercise.name));
    }
  }
  return added;
}

function supplementSessionsToTime(
  days: PlanDay[],
  sessions: ResolvedSession[],
  catalog: PlanningCatalogExercise[],
  profile: PlanningProfile,
  beginner: boolean,
  fullBody: boolean,
  maxSeconds: number,
  priorityOnly = false,
) {
  const byName = new Map(catalog.map((exercise) => [exercise.name, exercise]));
  const templateNames = new Set([
    ...sessions.map((session) => session.source),
    ...workoutReplacementSessions(normalizeTrainingPlace(profile.trainingPlace) === "Gimnasio" ? "Gimnasio" : "Casa", beginner ? "beginner" : "intermediate"),
  ].flatMap((day) => day.exercises.flatMap((item) => [item.name, ...(item.alternatives ?? [])])));
  const priorities = priorityMuscles(profile);
  if (priorityOnly && !priorities.size) return [];
  const additions: Array<{ day: PlanDay; exercise: PlanExercise; group: string }> = [];
  const lower = new Set(["quadriceps", "hamstrings", "glutes", "calves", "lower_back"]);
  const upper = new Set(["pectorals", "lats", "deltoids", "biceps", "triceps"]);
  const groupOf = (name: string) => {
    const muscle = byName.get(name)?.primaryMuscle;
    return muscle ? normalizeSummaryMuscle(muscle) : null;
  };
  const weeklySets = new Map<string, number>();
  const uses = new Map<string, number>();
  for (const day of days) for (const exercise of day.exercises) {
    const group = groupOf(exercise.name);
    if (group) weeklySets.set(group, (weeklySets.get(group) ?? 0) + exercise.sets);
    const key = twoDayVarietyKey(exercise.name);
    uses.set(key, (uses.get(key) ?? 0) + 1);
  }
  for (;;) {
    let added = false;
    for (const [index, day] of days.entries()) {
      const currentGroups = new Set(day.exercises.map((exercise) => groupOf(exercise.name)).filter((group): group is string => Boolean(group)));
      const allowedGroups = new Set([...currentGroups, ...(sessions[index].source.namedMuscles ?? []).map(normalizeSummaryMuscle)]);
      for (const group of priorities) {
        if ((upper.has(group) && [...currentGroups].some((item) => upper.has(item))) ||
          (lower.has(group) && [...currentGroups].some((item) => lower.has(item)))) allowedGroups.add(group);
      }
      const usedToday = new Set(day.exercises.map((exercise) => twoDayVarietyKey(exercise.name)));
      const movements = new Set(day.exercises.map((exercise) => mainMovement(exercise.name)).filter(Boolean));
      const adjacent = new Set([days[index - 1], days[index + 1]].flatMap((neighbor) =>
        neighbor?.exercises.map((exercise) => groupOf(exercise.name)).filter((group): group is string => Boolean(group)) ?? []));
      const currentSeconds = estimateStrengthSeconds(day.exercises);
      const requestedSeconds = (profile.sessionMinutes || 60) * 60;
      const focus = sessions[index].source.name.includes("énfasis en cuádriceps") ? "quadriceps"
        : sessions[index].source.name.includes("énfasis en parte posterior") ? "hamstrings" : null;
      const opposite = focus === "quadriceps" ? "hamstrings" : "quadriceps";
      const setsFor = (group: string) => day.exercises.reduce((total, entry) =>
        total + (groupOf(entry.name) === group ? entry.sets : 0), 0);
      const compensateForInjury = Boolean(profile.restrictions?.length) &&
        currentSeconds < requestedSeconds * shortSessionThreshold;
      const candidates = catalog.flatMap((exercise) => {
        if (!exercise.primaryMuscle || usedToday.has(twoDayVarietyKey(exercise.name))) return [];
        const group = normalizeSummaryMuscle(exercise.primaryMuscle);
        const coreExercises = day.exercises.filter((entry) => groupOf(entry.name) === "core").length;
        const dedicatedCore = sessions[index].source.name.toLowerCase().includes("core");
        if (group === "core" && !priorities.has("core") && coreExercises >= (dedicatedCore ? 2 : 1)) return [];
        if (!priorities.has(group) && currentSeconds >= requestedSeconds * shortSessionThreshold &&
          (uses.get(twoDayVarietyKey(exercise.name)) ?? 0) > 0) return [];
        if (priorityOnly && !priorities.has(group)) return [];
        if (!groupLabels[group] || (!fullBody && !allowedGroups.has(group) && !compensateForInjury) ||
          (!fullBody && !currentGroups.has(group) && adjacent.has(group))) return [];
        const movement = mainMovement(exercise.name);
        const slot = movement === "push" ? 2 : movement === "pull" ? 3 : 6;
        if (!fullBodySlotCompatible(exercise, slot, profile.restrictions ?? [], profile, beginner)) return [];
        const tier = twoDayCandidateTier(exercise, slot, index % 2);
        if (tier !== null && !isPushupVariation(exercise.name) && day.exercises.some((entry) => {
          const current = byName.get(entry.name);
          const currentTier = current && twoDayCandidateTier(current, slot, index % 2);
          return currentTier !== null && currentTier !== undefined && currentTier < tier;
        })) return [];
        const classified = [0, 1, 2, 3, 4, 5, 6].some((slot) =>
          [0, 1].some((dayIndex) => twoDayCandidateTier(exercise, slot, dayIndex) !== null));
        if (!classified && !templateNames.has(exercise.name)) return [];
        const basePrescription = {
          name: exercise.name, sets: 3,
          repetitions: twoDayTimedCore(exercise.name) ? "20-30 segundos" : profile.goal.includes("Perder") ? "10-12" : "8-12",
          restSeconds: automaticRestSeconds(profile, exercise),
        };
        const sameGroup = day.exercises.filter((entry) => groupOf(entry.name) === group).length;
        const concentrationCost = Math.max(0, sameGroup - 1) * (beginner ? 2.5 : 1.5) * 60 *
          Math.min(1, currentSeconds / requestedSeconds);
        const options = (beginner ? [3] : [3, 4]).map((sets) => ({
          sets, seconds: estimateStrengthSeconds([...day.exercises, { ...basePrescription, sets }]),
        })).filter(({ sets, seconds }) => (!focus || group !== opposite || setsFor(focus) > setsFor(opposite) + sets) &&
          seconds <= maxSeconds &&
          Math.abs(currentSeconds - requestedSeconds) - Math.abs(seconds - requestedSeconds) >=
            Math.max(0, concentrationCost - (priorities.has(group) ? 180 : 0)))
          .sort((a, b) => Math.abs(a.seconds - requestedSeconds) - Math.abs(b.seconds - requestedSeconds) || b.seconds - a.seconds);
        const choice = options[0];
        if (!choice) return [];
        return [{ exercise, group, repeatedMovement: Boolean(movement && movements.has(movement)),
          prescription: { ...basePrescription, sets: choice.sets } }];
      }).sort((a, b) =>
        Number(priorities.has(b.group)) - Number(priorities.has(a.group)) ||
        Number(a.repeatedMovement) - Number(b.repeatedMovement) ||
        (uses.get(twoDayVarietyKey(a.exercise.name)) ?? 0) - (uses.get(twoDayVarietyKey(b.exercise.name)) ?? 0) ||
        (weeklySets.get(a.group) ?? 0) - (weeklySets.get(b.group) ?? 0) ||
        Number(hasExternalResistance(b.exercise)) - Number(hasExternalResistance(a.exercise)) ||
        a.exercise.name.localeCompare(b.exercise.name));
      const choice = candidates[0];
      if (!choice) continue;
      day.exercises.push(choice.prescription);
      additions.push({ day, exercise: choice.prescription, group: choice.group });
      weeklySets.set(choice.group, (weeklySets.get(choice.group) ?? 0) + choice.prescription.sets);
      const key = twoDayVarietyKey(choice.exercise.name);
      uses.set(key, (uses.get(key) ?? 0) + 1);
      added = true;
    }
    if (!added) break;
  }
  return additions;
}

function addFifthSetsForScarcity(
  days: PlanDay[],
  catalog: PlanningCatalogExercise[],
  profile: PlanningProfile,
  beginner: boolean,
) {
  const byName = new Map(catalog.map((exercise) => [exercise.name, exercise]));
  const groupOf = (name: string) => {
    const muscle = byName.get(name)?.primaryMuscle;
    return muscle ? normalizeSummaryMuscle(muscle) : null;
  };
  const requested = (profile.sessionMinutes || 60) * 60;
  for (const [index, day] of days.entries()) {
    if (day.exercises.length < 2 || day.exercises.length > 3 ||
      estimateStrengthSeconds(day.exercises) >= requested * shortSessionThreshold) continue;
    const used = new Set(day.exercises.map((exercise) => twoDayVarietyKey(exercise.name)));
    const adjacent = new Set((days.length > 1
      ? [days[(index + days.length - 1) % days.length], days[(index + 1) % days.length]] : []).flatMap((neighbor) =>
      neighbor?.exercises.map((exercise) => groupOf(exercise.name)) ?? []));
    for (const exercise of day.exercises) {
      const group = groupOf(exercise.name);
      if (!group || group === "core" || group === "lower_back" || adjacent.has(group) || exercise.sets !== 4) continue;
      const unusedAlternative = catalog.some((entry) => {
        if (!entry.primaryMuscle || normalizeSummaryMuscle(entry.primaryMuscle) !== group ||
          used.has(twoDayVarietyKey(entry.name))) return false;
        const movement = mainMovement(entry.name);
        const slot = movement === "push" ? 2 : movement === "pull" ? 3 : 6;
        return fullBodySlotCompatible(entry, slot, profile.restrictions ?? [], profile, beginner);
      });
      if (unusedAlternative) continue;
      const before = estimateStrengthSeconds(day.exercises);
      exercise.sets = 5;
      const after = estimateStrengthSeconds(day.exercises);
      if (after > requested * sessionTimeAllowance ||
        Math.abs(after - requested) >= Math.abs(before - requested)) exercise.sets = 4;
    }
  }
}

function planAvailableSessions(
  profile: PlanningProfile,
  catalog: PlanningCatalogExercise[],
  template: WorkoutTemplate,
  base: ResolvedSession[],
  beginner: boolean,
  count: number,
  allowAdaptation: boolean,
) {
  if (!allowAdaptation) {
    throw new PlanningAvailabilityError("La rutina necesita una adaptación. Revisa la propuesta antes de activarla.");
  }
  const restrictions = profile.restrictions ?? [];
  const templateNames = new Set([
    ...base.map((day) => day.source),
    ...workoutReplacementSessions(template.place, template.level),
    ...automaticFullBodySessions(template.place, template.level, 2),
  ].flatMap((day) => day.exercises.flatMap((item) => [item.name, ...(item.alternatives ?? [])])));
  const candidates = catalog.flatMap((exercise) => {
    const movement = mainMovement(exercise.name);
    const slot = movement === "push" ? 2 : movement === "pull" ? 3 : 6;
    if (!exercise.primaryMuscle || !fullBodySlotCompatible(exercise, slot, restrictions, profile, beginner)) return [];
    const group = normalizeSummaryMuscle(exercise.primaryMuscle);
    if (!groupLabels[group]) return [];
    const classified = [0, 1, 2, 3, 4, 5, 6].some((slot) =>
      [0, 1].some((day) => twoDayCandidateTier(exercise, slot, day) !== null));
    const accessory = ["Abducción de cadera en cuadrupedia", "Elevación lateral de pierna tumbado",
      "Patada de glúteos en cuadrupedia", "Extensión de espalda tipo Superman"].includes(exercise.name);
    return classified || accessory || templateNames.has(exercise.name) ? [{ exercise, group }] : [];
  });
  if (new Set(candidates.map(({ exercise }) => twoDayVarietyKey(exercise.name))).size < 2) {
    throw new PlanningAvailabilityError("No hay suficientes ejercicios diferentes del catálogo que pasen los filtros de material, nivel y restricciones. Revisa los datos y consulta a un profesional antes de entrenar.");
  }

  const lower = new Set(["quadriceps", "hamstrings", "glutes", "calves", "lower_back"]);
  const upper = new Set(["pectorals", "lats", "deltoids", "biceps", "triceps"]);
  const hasBothRegions = candidates.some((item) => lower.has(item.group)) && candidates.some((item) => upper.has(item.group));
  const priorities = priorityMuscles(profile);
  const requestedSeconds = (profile.sessionMinutes || 60) * 60;
  const maxSeconds = requestedSeconds * sessionTimeAllowance;
  const families = new Map(candidates.map((item) => [item.exercise.name, exerciseFamily(item.exercise.name, item.group)]));
  const groupByName = new Map(candidates.map((item) => [item.exercise.name, item.group]));

  function build(dayCount: number, minimum: number, offset: number) {
    const days: PlanDay[] = Array.from({ length: dayCount }, () => ({ name: "", exercises: [] }));
    const groupsForDay = days.map(() => new Set<string>());
    const groupSets = new Map<string, number>();
    const uses = new Map<string, number>();
    function choose(index: number, sets = 3, filling = false) {
      const day = days[index];
      const groups = groupsForDay[index];
      const previous = groupsForDay[(index + dayCount - 1) % dayCount];
      const next = groupsForDay[(index + 1) % dayCount];
      const preferred = index % 2 === 0 ? upper : lower;
      const usedToday = new Set(day.exercises.map((exercise) => twoDayVarietyKey(exercise.name)));
      const familyCounts = new Map<string, number>();
      const groupCounts = new Map<string, number>();
      for (const exercise of day.exercises) {
        const family = families.get(exercise.name);
        if (family) familyCounts.set(family, (familyCounts.get(family) ?? 0) + 1);
        const group = groupByName.get(exercise.name);
        if (group) groupCounts.set(group, (groupCounts.get(group) ?? 0) + 1);
      }
      return candidates.flatMap((item) => {
        const key = twoDayVarietyKey(item.exercise.name);
        if (usedToday.has(twoDayVarietyKey(item.exercise.name))) return [];
        if (item.group === "core" && !priorities.has("core") && (groupCounts.get("core") ?? 0) >= 1) return [];
        const family = families.get(item.exercise.name);
        if (family && family !== "flexiones" && (familyCounts.get(family) ?? 0) >= 1) return [];
        const prescription = {
          name: item.exercise.name, sets,
          repetitions: twoDayTimedCore(item.exercise.name) ? "20-30 segundos" : profile.goal.includes("Perder") ? "10-12" : "8-12",
          restSeconds: automaticRestSeconds(profile, item.exercise),
        };
        const currentSeconds = estimateStrengthSeconds(day.exercises);
        const nextSeconds = estimateStrengthSeconds([...day.exercises, prescription]);
        const adjacentGroups = Number(previous.has(item.group)) + Number(next.has(item.group));
        // Penalize padding repeated groups; this is not an individual recovery assessment.
        if (nextSeconds > maxSeconds || (filling && !usefulAddition(currentSeconds, nextSeconds, requestedSeconds,
          (groupCounts.get(item.group) ?? 0) + (restrictions.length ? adjacentGroups * 2 : 0),
          beginner, priorities.has(item.group)))) return [];
        const regionPenalty = hasBothRegions && item.group !== "core" && !preferred.has(item.group) ? 20 : 0;
        const adjacentFamilies = family ? [days[index - 1], days[index + 1]].filter((neighbor) =>
          neighbor?.exercises.some((entry) => families.get(entry.name) === family)).length : 0;
        const score = (groupSets.get(item.group) ?? 0) * (priorities.has(item.group) ? 5 : 10) + Number(groups.has(item.group)) * 20 +
          (uses.get(key) ?? 0) * 12 + regionPenalty + adjacentGroups * 35 + adjacentFamilies * 20 +
          Number(!mainMovement(item.exercise.name)) * 8 +
          Number(restrictions.includes("shoulder_injury") && item.exercise.restrictions.includes("shoulder_injury")) * 12 -
          Number(hasExternalResistance(item.exercise)) * 6 - Number(priorities.has(item.group)) * 12;
        return [{ ...item, key, prescription, score }];
      }).sort((a, b) => a.score - b.score || a.exercise.name.localeCompare(b.exercise.name))[0];
    }
    function add(index: number, choice: NonNullable<ReturnType<typeof choose>>) {
      days[index].exercises.push(choice.prescription);
      groupsForDay[index].add(choice.group);
      uses.set(choice.key, (uses.get(choice.key) ?? 0) + 1);
      groupSets.set(choice.group, (groupSets.get(choice.group) ?? 0) + choice.prescription.sets);
    }
    for (let round = 0; round < minimum; round++) {
      for (let step = 0; step < dayCount; step++) {
        const index = (step + offset) % dayCount;
        const choice = choose(index);
        if (!choice) return null;
        add(index, choice);
      }
    }
    const byName = new Map(candidates.map((item) => [item.exercise.name, item]));
    function increaseSets(maxTarget: number, priorityOnly = false) {
      for (let target = 3; target <= maxTarget; target++) {
        for (let step = 0; step < dayCount; step++) {
          const index = (step + offset) % dayCount;
          const day = days[index];
          for (const exercise of day.exercises) {
            const item = byName.get(exercise.name)!;
            if (exercise.sets !== target - 1 || (priorityOnly && !priorities.has(item.group))) continue;
            const before = estimateStrengthSeconds(day.exercises);
            exercise.sets++;
            const after = estimateStrengthSeconds(day.exercises);
            if (after > maxSeconds || Math.abs(after - requestedSeconds) > Math.abs(before - requestedSeconds)) exercise.sets--;
            else groupSets.set(item.group, (groupSets.get(item.group) ?? 0) + 1);
          }
        }
      }
    }
    increaseSets(4, true);
    for (;;) {
      let added = false;
      for (let step = 0; step < dayCount; step++) {
        const index = (step + offset) % dayCount;
        const choice = choose(index, 3, true);
        if (choice) {
          add(index, choice);
          added = true;
        }
      }
      if (!added) break;
    }
    increaseSets(4);
    const targetSeconds = requestedSeconds * shortSessionThreshold;
    for (;;) {
      let best: { from: number; to: number; exercise: PlanExercise; improvement: number } | null = null;
      for (const [from, source] of days.entries()) {
        if (source.exercises.length <= 2) continue;
        const sourceSeconds = estimateStrengthSeconds(source.exercises);
        for (const exercise of source.exercises) {
          const group = groupByName.get(exercise.name)!;
          const family = families.get(exercise.name);
          const remaining = source.exercises.filter((entry) => entry !== exercise);
          const newSourceSeconds = estimateStrengthSeconds(remaining);
          for (const [to, destination] of days.entries()) {
            if (from === to) continue;
            const destinationSeconds = estimateStrengthSeconds(destination.exercises);
            if (destinationSeconds >= targetSeconds ||
              destination.exercises.some((entry) => twoDayVarietyKey(entry.name) === twoDayVarietyKey(exercise.name) ||
                (family && family !== "flexiones" && families.get(entry.name) === family))) continue;
            if (group === "core" && !priorities.has("core") &&
              destination.exercises.some((entry) => groupByName.get(entry.name) === "core")) continue;
            const neighbors = [to - 1, to + 1].filter((index) => index >= 0 && index < days.length);
            const repeatsWithNeighbors = neighbors.filter((index) =>
              (index === from ? remaining : days[index].exercises).some((entry) =>
                groupByName.get(entry.name) === group || (family && families.get(entry.name) === family))).length;
            const newDestinationSeconds = estimateStrengthSeconds([...destination.exercises, exercise]);
            if (newDestinationSeconds > maxSeconds) continue;
            const deficit = (seconds: number) => Math.max(0, targetSeconds - seconds) ** 2;
            const improvement = deficit(sourceSeconds) + deficit(destinationSeconds) -
              deficit(newSourceSeconds) - deficit(newDestinationSeconds) - repeatsWithNeighbors * (5 * 60) ** 2;
            if (improvement > 0 && (!best || improvement > best.improvement)) best = { from, to, exercise, improvement };
          }
        }
      }
      if (!best) break;
      const group = groupByName.get(best.exercise.name)!;
      const source = days[best.from];
      source.exercises.splice(source.exercises.indexOf(best.exercise), 1);
      days[best.to].exercises.push(best.exercise);
      if (!source.exercises.some((entry) => groupByName.get(entry.name) === group)) groupsForDay[best.from].delete(group);
      groupsForDay[best.to].add(group);
    }
    for (const [index, day] of days.entries()) day.name = nameForGroups(groupsForDay[index]);
    return { days, groupsForDay, groupSets };
  }

  let result: ReturnType<typeof build> = null;
  let bestScore = Number.POSITIVE_INFINITY;
  const minimums = requestedSeconds >= 25 * 60 ? [3, 2, 1] : [2, 1];
  for (let dayCount = count; dayCount >= 2; dayCount--) {
    for (const minimum of minimums) {
      for (let offset = 0; offset < dayCount; offset++) {
        const proposal = build(dayCount, minimum, offset);
        if (!proposal) continue;
        const targetSets = requestedSeconds >= 40 * 60 ? (beginner ? 8 : 10) : requestedSeconds >= 25 * 60 ? 8 : 4;
        const prioritySets = [...priorities].reduce((total, group) => total + (proposal.groupSets.get(group) ?? 0), 0);
        const recoveryOverlap = proposal.groupsForDay.reduce((total, groups, index) =>
          total + (index > 0 ? overlap(groups, proposal.groupsForDay[index - 1]) : 0), 0);
        const score = recoveryOverlap * 5 - prioritySets * 3 + proposal.days.reduce((total, day, index) => {
          const sets = day.exercises.reduce((sum, exercise) => sum + exercise.sets, 0);
          const timeShortfall = Math.max(0, requestedSeconds * 0.9 - estimateStrengthSeconds(day.exercises)) / 60;
          const severeShortfall = Math.max(0, requestedSeconds * 0.6 - estimateStrengthSeconds(day.exercises)) / 60;
          const movements = day.exercises.map((exercise) => mainMovement(exercise.name)).filter(Boolean);
          const repeatedMovements = movements.length - new Set(movements).size;
          const targetExercises = proposal.groupsForDay[index].size > 1 ? 3 : 2;
          return total + Math.max(0, targetSets - sets) * 2 + Math.max(0, targetExercises - day.exercises.length) * 5 +
            repeatedMovements * 3 + timeShortfall + severeShortfall * 10 + Number(day.exercises.length === 1) * 20;
        }, 0);
        if (score < bestScore) {
          result = proposal;
          bestScore = score;
        }
      }
    }
    if (result) break;
  }
  if (!result) {
    throw new PlanningAvailabilityError("No hay ejercicios compatibles que quepan en el tiempo indicado. Revisa tu disponibilidad y consulta a un profesional antes de entrenar.");
  }
  const { days, groupSets } = result;
  addFifthSetsForScarcity(days, catalog, profile, beginner);
  const missingGroups = Object.keys(groupLabels).filter((group) => !groupSets.get(group)).map((group) => groupLabels[group]);
  const reasons = [
    `La distribución elegida no se ha podido mantener con el material, nivel, restricciones y tiempo indicados. Se ha preparado una distribución diferente de ${days.length} sesiones${days.length < count ? ` frente a las ${count} solicitadas` : ""}; revisa sus ejercicios y los cambios.`,
    "Los filtros y límites son orientativos y no garantizan la seguridad ni la recuperación. Si tienes una lesión o molestias, revisa la propuesta con un profesional sanitario antes de entrenar.",
  ];
  if (restrictions.includes("shoulder_injury")) {
    reasons.push("Los ejercicios de pecho, espalda u otros grupos pueden implicar el hombro. Respeta las indicaciones de tu profesional sanitario y detente ante dolor o síntomas.");
  }
  if (days.some((day) => estimateStrengthSeconds(day.exercises) < requestedSeconds * shortSessionThreshold)) {
    reasons.push("Algunas sesiones quedan bastante por debajo del tiempo disponible con los ejercicios compatibles. Revisa la distribución o el material.");
  }
  if (days.some((day) => estimateStrengthSeconds(day.exercises) > requestedSeconds)) {
    reasons.push("Algunas sesiones superan el tiempo indicado en la estimación, dentro del margen del 10 %. Revisa la duración antes de entrenar.");
  }
  const missingPriorities = [...priorities].filter((group) => !groupSets.get(group));
  if (missingPriorities.length) {
    reasons.push(`No se ha podido incluir trabajo directo de ${missingPriorities.map((group) => groupLabels[group] ?? group).join(", ")} entre las prioridades.`);
  }
  if (days.some((day) => day.exercises.length === 1)) {
    reasons.push("La sesión disponible contiene un solo ejercicio y no constituye una rutina completa. Consulta a un profesional para ampliarla.");
  }
  reasons.push(...workoutRecoveryReviews(catalog, days));
  reasons.push(...workoutLoadAndDurationReviews(profile, catalog, days));
  const workoutAdaptations: WorkoutAdaptation[] = [
    ...(missingGroups.length ? [{ kind: "coverage" as const, missingGroups }] : []),
    { kind: "review", reasons },
  ];
  return {
    structure: `Rutina adaptada · ${days.length} ${days.length === 1 ? "sesión" : "sesiones"}`,
    workoutAdaptations,
    days: orderAutomaticSessions(days, catalog, profile),
  };
}

export function planCatalogWorkout(profile: PlanningProfile, catalog: PlanningCatalogExercise[], allowAdaptation: boolean) {
  if (!Array.isArray(profile.trainingEquipment)) {
    throw new PlanningAvailabilityError("Indica el material disponible en la revisión de entrenamiento antes de generar la rutina.");
  }
  const place = normalizeTrainingPlace(profile.trainingPlace);
  if (!place) throw new PlanningAvailabilityError("Indica dónde entrenas antes de generar la rutina.");
  const experience = ["Nunca he entrenado", "Menos de 1 año", "Entre 1 y 3 años", "Entre 3 y 5 años", "Más de 5 años"];
  if (!experience.includes(profile.experience)) throw new PlanningAvailabilityError("Revisa tu experiencia antes de generar la rutina.");
  const restrictions = profile.restrictions ?? [];
  if (!Array.isArray(restrictions) || restrictions.some((restriction) => typeof restriction !== "string" ||
    (injuryLabelsFromRestrictions([restriction])[0] === "Ninguna" && !catalog.some((exercise) => exercise.restrictions.includes(restriction))))) {
    throw new PlanningAvailabilityError("No se pueden verificar algunas restricciones de tu perfil. Revísalas con un profesional antes de generar la rutina.");
  }
  const beginner = usesBeginnerBase(profile);
  const level: WorkoutTemplate["level"] = beginner ? "beginner" : "intermediate";
  const count = Math.min(6, Math.max(2, profile.daysPerWeek));
  const selectedSixDays = count === 6 && profile.workoutDistributionSix !== undefined && profile.workoutDistributionSix !== "automatic";
  const byName = new Map(catalog.map((exercise) => [exercise.name, exercise]));
  const readiness = advancedTrainingReadiness({
    experience: profile.experience,
    training_continuity: profile.trainingContinuity,
    training_technique: profile.trainingTechnique,
  });
  const advancedCandidate = !selectedSixDays && profile.workoutDistributionFour !== "muscle_groups" && readiness === "ready" &&
    (profile.experience === experienceOptions[3] || profile.experience === experienceOptions[4]) &&
    profile.restrictionsKnown !== false && Array.isArray(profile.restrictions) && restrictions.length === 0 &&
    ["Ganar masa muscular", "Recomposición corporal", "Mejorar rendimiento"].includes(profile.goal) &&
    profile.sessionMinutesKnown !== false && Number.isFinite(profile.sessionMinutes) && profile.sessionMinutes > 0
    ? workoutTemplates.find((template) =>
      template.automaticEligible === true && template.level === "advanced" && template.evidence &&
      template.days.length === profile.daysPerWeek && (place === "Mixto" || template.place === place) &&
      template.days.every((day) => day.exercises.every((exercise) => exercise.sets >= 3 && exercise.sets <= 4) &&
        estimateStrengthSeconds(day.exercises) + (template.estimatedExtraMinutes ?? 0) * 60 <= profile.sessionMinutes * 60 &&
        new Set(day.exercises.map((item) => item.name)).size === day.exercises.length &&
        day.exercises.every((item) => {
          const entry = byName.get(item.name);
          return entry && isPlanningExerciseCompatible(entry, restrictions, profile.trainingEquipment!, false);
        })))
    : undefined;
  if (advancedCandidate?.evidence) {
    const evidence = advancedCandidate.evidence;
    const days = advancedCandidate.days.map((day) => ({
      name: day.name,
      exercises: day.exercises.map(({ name, sets, repetitions, restSeconds }) => ({ name, sets, repetitions, restSeconds })),
    }));
    return {
      structure: advancedCandidate.name,
      days,
      workoutAdaptations: [{
        kind: "review" as const,
        reasons: [
          `${evidence.attribution} ${evidence.url} Licencia: ${evidence.licenseUrl}`,
          ...evidence.differences,
          ...evidence.guidance,
          "Tu experiencia, continuidad y técnica son autodeclaradas; no se ha comprobado tu capacidad de recuperación ni se garantiza que esta rutina sea adecuada. Revisa la propuesta con un profesional.",
          "Las prioridades musculares no modifican esta adaptación. El margen de tiempo adicional es orientativo y no garantiza que la sesión quepa.",
          ...workoutLoadAndDurationReviews(profile, catalog, days),
        ],
      }],
    };
  }
  const candidates = workoutTemplates.filter((template) =>
    template.variant === "base" && template.level === level && template.days.length === count && (place === "Mixto" || template.place === place));
  if (!candidates.length) throw new PlanningAvailabilityError("No hay una rutina preparada para tus días, experiencia y lugar de entrenamiento.");
  const fullBodyFourDays = count === 4 && profile.workoutDistributionFour === "full_body";
  const fullBodyRules = count <= 3 || fullBodyFourDays;
  const selectedFiveDays = count === 5 && profile.workoutDistributionFive !== undefined && profile.workoutDistributionFive !== "automatic";
  const selectedSplit = selectedFiveDays || selectedSixDays;
  const priorities = priorityMuscles(profile);
  const splitThreeDays = count === 3 && profile.workoutDistribution === "torso_leg_torso";
  const reviews = candidates.map((template) => {
    const split = splitThreeDays ? threeDaySplit(template.place, level) : null;
    const splitFive = selectedFiveDays && profile.workoutDistributionFive && profile.workoutDistributionFive !== "automatic"
      ? fiveDaySplit(template.place, level, profile.workoutDistributionFive, priorities) : null;
    const splitSix = selectedSixDays && profile.workoutDistributionSix && profile.workoutDistributionSix !== "automatic"
      ? sixDaySplit(template.place, level, profile.workoutDistributionSix, priorities) : null;
    const splitSelected = splitSix ?? splitFive;
    const templateDays = split ? split.days : count === 2 || count === 3 || fullBodyFourDays
      ? automaticFullBodySessions(template.place, level, count)
      : count === 4 ? automaticFourDaySessions(template.place, level, priorities) : splitSelected ? splitSelected.days : template.days;
    return {
      template,
      sessions: splitSelected
        ? resolveSplitSessions(splitSelected.days, splitSelected.candidateSlots, byName, profile, beginner,
          splitFive && profile.workoutDistributionFive === "muscle_groups" ? 3 : undefined)
        : fullBodyRules
        ? resolveFullBodySessions(templateDays, byName, profile, beginner, split?.candidateSlots)
        : templateDays.map((day) => resolveSession(day, byName, profile, beginner)),
    };
  });
  reviews.sort((a, b) =>
    a.sessions.reduce((sum, day) => sum + day.missing.length + day.injured.length, 0) -
    b.sessions.reduce((sum, day) => sum + day.missing.length + day.injured.length, 0));
  const { template, sessions: base } = reviews[0];
  const hasFullBodyUpper = base.some((day) => ["pectorals", "lats", "deltoids"].some((group) => day.groups.has(group)));
  const hasFullBodyLower = base.some((day) => ["quadriceps", "hamstrings", "glutes", "lower_back"].some((group) => day.groups.has(group)));
  const missingPrimarySession = base.some((day) => !day.exercises.some((item) => !item.prescription.optional));
  if ((restrictions.length && base.some((day) => day.injured.length)) ||
    (splitThreeDays && missingPrimarySession) ||
    (selectedSplit && (!hasFullBodyUpper || !hasFullBodyLower)) ||
    (fullBodyFourDays && (!hasFullBodyUpper || !hasFullBodyLower || missingPrimarySession))) {
    return planAvailableSessions(profile, catalog, template, base, beginner, count, allowAdaptation);
  }
  const restructure = base.some((day) => !day.exercises.some((item) => !item.prescription.optional) || (count >= 4 && !fullBodyFourDays && day.injured.length > 0));
  const replacements = workoutReplacementSessions(template.place, level)
    .map((day) => resolveSession(day, byName, profile, beginner, undefined, undefined, undefined, undefined, true))
    .filter((day) => day.exercises.length > 0 && !day.missing.length && !day.injured.length);
  if (restructure && count < 4 && !replacements.length) {
    return planAvailableSessions(profile, catalog, template, base, beginner, count, allowAdaptation);
  }
  const rebuiltIndices = new Set(base.flatMap((day, index) =>
    !day.exercises.some((item) => !item.prescription.optional) ? [index] : []));
  const selected = restructure && count >= 4
    ? rebuildMissingSessions(base, catalog, profile, beginner)
    : chooseSessions(base, replacements, restructure);
  const supplemented = fullBodyRules && !splitThreeDays && supplementIncompleteFullBodySessions(selected, catalog, profile, beginner);
  const days = selected.map((session) => ({
    name: adaptedName(session),
    exercises: session.exercises.map(({ exercise, prescription }) => ({
      name: exercise.name,
      sets: 3,
      repetitions: prescription.repetitions.includes("segundos") ? prescription.repetitions : profile.goal.includes("Perder") ? "10-12" : prescription.repetitions,
      restSeconds: automaticRestSeconds(profile, exercise),
    })),
  }));
  const reasons: string[] = [];
  if (supplemented) {
    reasons.push("Se han añadido ejercicios complementarios compatibles. No sustituyen los movimientos principales indicados como pendientes.");
  }
  if (readiness === "ready" && profile.workoutDistributionFour !== "muscle_groups") {
    reasons.push("No se ha encontrado una adaptación avanzada completa que cumpla los criterios automáticos de perfil, objetivo, días, material, restricciones y tiempo. Se propone una base anterior, pendiente de revisión profesional.");
  }
  if (beginner && !profile.experience.includes("Nunca") && !profile.experience.includes("Menos")) {
    reasons.push("Se ha elegido una base inicial por la continuidad o la autoevaluación técnica indicadas. Es un punto de partida orientativo; consulta a un profesional para ajustarlo.");
  }
  const workoutAdaptations: WorkoutAdaptation[] = [];
  const minutes = profile.sessionMinutes || 60;
  const maxSeconds = minutes * 60 * sessionTimeAllowance;
  for (const [index, day] of days.entries()) {
    while (estimateStrengthSeconds(day.exercises) > maxSeconds) {
      const removable = day.exercises.findLastIndex((exercise) => selected[index].exercises
        .some((item) => item.exercise.name === exercise.name && item.prescription.optional));
      if (removable < 0) return planAvailableSessions(profile, catalog, template, base, beginner, count, allowAdaptation);
      day.exercises.splice(removable, 1);
    }
  }
  supplementSessionsToTime(days, selected, catalog, profile, beginner,
    fullBodyRules && !splitThreeDays, maxSeconds, true);
  for (const day of days) for (const exercise of [...day.exercises].sort((a, b) => {
    const aGroup = byName.get(a.name)?.primaryMuscle;
    const bGroup = byName.get(b.name)?.primaryMuscle;
    return Number(Boolean(bGroup && priorities.has(normalizeSummaryMuscle(bGroup)))) -
      Number(Boolean(aGroup && priorities.has(normalizeSummaryMuscle(aGroup))));
  })) {
    if (exercise.sets !== 3) continue;
    const before = estimateStrengthSeconds(day.exercises);
    exercise.sets = 4;
    const after = estimateStrengthSeconds(day.exercises);
    if (after > maxSeconds || Math.abs(after - minutes * 60) > Math.abs(before - minutes * 60)) {
      exercise.sets = 3;
    }
  }
  supplementSessionsToTime(days, selected, catalog, profile, beginner, fullBodyRules && !splitThreeDays, maxSeconds);
  addFifthSetsForScarcity(days, catalog, profile, beginner);
  for (const [index, day] of days.entries()) {
    const session = selected[index];
    const unfilled = [...session.missing];
    if (!day.exercises.length) return planAvailableSessions(profile, catalog, template, base, beginner, count, allowAdaptation);
    const remainingGroups = new Set(day.exercises.flatMap((exercise) => {
      const group = byName.get(exercise.name)?.primaryMuscle;
      return group ? [normalizeSummaryMuscle(group)] : [];
    }));
    if (rebuiltIndices.has(index) || ((count === 4 || selectedSplit) && session.source.namedMuscles?.some((group) => !remainingGroups.has(group))) ||
      (!fullBodyRules && restrictions.length > 0 && [...remainingGroups].some((group) => !session.groups.has(group)))) {
      day.name = nameForGroups(remainingGroups);
    }
    if (unfilled.length) {
      if (!allowAdaptation) throw new PlanningAvailabilityError(`No hay ejercicios compatibles para ${unfilled.join(", ")} en ${day.name}. Revisa tu material y restricciones.`);
      workoutAdaptations.push({ dayIndex: index + 1, dayName: day.name, plannedExercises: day.exercises.length + unfilled.length, actualExercises: day.exercises.length, unfilled });
    }
  }
  if (minutes >= 30 && minutes <= 60 && days.some((day) =>
    day.exercises.length < 2 || estimateStrengthSeconds(day.exercises) < minutes * 60 * 0.4)) {
    return planAvailableSessions(profile, catalog, template, base, beginner, count, allowAdaptation);
  }
  if (minutes >= 30 && days.some((day) => estimateStrengthSeconds(day.exercises) < minutes * 60 * shortSessionThreshold)) {
    reasons.push("Algunas sesiones quedan bastante por debajo del tiempo disponible con los ejercicios compatibles. Revisa la distribución o el material.");
  }
  const directGroups = new Set(days.flatMap((day) => day.exercises.flatMap((exercise) => {
    const group = byName.get(exercise.name)?.primaryMuscle;
    return group ? [normalizeSummaryMuscle(group)] : [];
  })));
  const groupsToReview = restructure && count >= 4 ? Object.keys(groupLabels)
    : ["quadriceps", "pectorals", "lats", "hamstrings", ...(fullBodyRules || selectedSplit ? ["deltoids"] : [])];
  const missingGroups = groupsToReview
    .filter((group) => !directGroups.has(group)).map((group) => groupLabels[group]);
  if (missingGroups.length) workoutAdaptations.push({ kind: "coverage", missingGroups });
  if (fullBodyRules) {
    const seen = new Set<string>();
    const repeated = new Set<string>();
    for (const day of days) for (const exercise of day.exercises) {
      const key = fullBodyVarietyKey(exercise.name, count);
      if (seen.has(key)) repeated.add(key);
      seen.add(key);
    }
    if (repeated.size) reasons.push(`Se repiten algunos ejercicios entre sesiones: ${[...repeated].join(", ")}. Revisa las alternativas disponibles si quieres más variedad.`);
  }
  if (fullBodyRules) {
    const bodyweightFallbacks = new Set<string>();
    for (const [index, day] of days.entries()) for (const exercise of day.exercises) {
      const selectedExercise = selected[index].exercises.find((item) => item.exercise.name === exercise.name);
      if (selectedExercise && !selectedExercise.prescription.optional && !hasExternalResistance(selectedExercise.exercise)) {
        bodyweightFallbacks.add(exercise.name);
      }
    }
    if (bodyweightFallbacks.size) reasons.push(`Se usa peso corporal porque no se ha seleccionado una alternativa con carga compatible y adecuada para estas plazas: ${[...bodyweightFallbacks].join(", ")}. Revisa las opciones de material y la adecuación de los ejercicios.`);
  }
  const focusGroups = days.map((day, index) => new Set(day.exercises.flatMap((exercise) => {
    const entry = selected[index].exercises.find((item) => item.exercise.name === exercise.name);
    return entry && !entry.prescription.optional && entry.exercise.primaryMuscle
      ? [normalizeSummaryMuscle(entry.exercise.primaryMuscle)] : [];
  })));
  if (restrictions.length && count > 2 && focusGroups.some((groups, index) =>
    index > 0 && overlap(groups, focusGroups[index - 1]) > 0)) {
    return planAvailableSessions(profile, catalog, template, base, beginner, count, allowAdaptation);
  }
  if (count === 4 && !fullBodyFourDays) {
    const fourthGroups = new Set(days[3].exercises.flatMap((exercise) => {
      const group = byName.get(exercise.name)?.primaryMuscle;
      return group ? [normalizeSummaryMuscle(group)] : [];
    }));
    const missingPriorities = [...priorities].filter((group) => !fourthGroups.has(group));
    if (missingPriorities.length) reasons.push(`No se ha podido incluir trabajo directo de ${missingPriorities.map((group) => groupLabels[group] ?? group).join(", ")} en la cuarta sesión. Revisa el material, las restricciones y el tiempo.`);
    if (!fourthGroups.has("deltoids") && !missingPriorities.includes("deltoids")) reasons.push("No se ha podido incluir trabajo directo de hombros en la cuarta sesión. Revisa el material, las restricciones y el tiempo.");
  }
  if (selectedSplit || fullBodyRules) {
    const missingPriorities = [...priorities].filter((group) => !directGroups.has(group));
    if (missingPriorities.length) reasons.push(`No se ha podido incluir trabajo directo de ${missingPriorities.map((group) => groupLabels[group] ?? group).join(", ")} entre las prioridades. Revisa el material y las restricciones.`);
  }
  if (selectedSplit) {
    const legGroups = [new Map<string, number>(), new Map<string, number>()];
    const legIndices = selectedSixDays ? profile.workoutDistributionSix === "push_pull_legs" ? [2, 5] : [1, 5] : [1, 4];
    for (const [position, index] of legIndices.entries()) for (const exercise of days[index].exercises) {
      const group = byName.get(exercise.name)?.primaryMuscle;
      if (group) {
        const normalized = normalizeSummaryMuscle(group);
        legGroups[position].set(normalized, (legGroups[position].get(normalized) ?? 0) + exercise.sets);
      }
    }
    if ((legGroups[0].get("quadriceps") ?? 0) <= (legGroups[0].get("hamstrings") ?? 0) ||
      (legGroups[1].get("hamstrings") ?? 0) <= (legGroups[1].get("quadriceps") ?? 0)) {
      reasons.push(selectedSixDays
        ? `No se ha podido mantener el énfasis previsto en cuádriceps en la sesión ${legIndices[0] + 1} o en isquiotibiales en la sesión ${legIndices[1] + 1}. Revisa la disponibilidad y la distribución.`
        : "No se ha podido mantener el énfasis previsto en cuádriceps en la segunda sesión o en isquiotibiales en la quinta. Revisa la disponibilidad y la distribución.");
    }
  }
  if (restrictions.length) reasons.push("Se han excluido ejercicios relacionados con las restricciones indicadas y, cuando ha sido necesario, se han reorganizado las sesiones. Las etiquetas no garantizan seguridad con una lesión: consulta a un profesional antes de entrenar.");
  if (restrictions.includes("shoulder_injury")) reasons.push("Los ejercicios de pecho, espalda u otros grupos pueden implicar el hombro. Respeta las indicaciones de tu profesional sanitario y detente ante dolor o síntomas.");
  if (restructure && !restrictions.length) reasons.push(count >= 4
    ? "Se han reconstruido sesiones con ejercicios compatibles porque faltan movimientos principales. Revisa la distribución y los grupos que no han podido incluirse."
    : "Se han sustituido sesiones por otras preparadas porque faltan ejercicios principales compatibles. Revisa que la nueva distribución se ajuste a tu disponibilidad y material.");
  if (restrictions.length) reasons.push(...workoutRecoveryReviews(catalog, days));
  if (!restrictions.length && count >= 4 && !fullBodyFourDays && focusGroups.some((groups, index) => index > 0 && overlap(groups, focusGroups[index - 1]) > 0))
    reasons.push("No se ha podido evitar que sesiones consecutivas compartan músculos principales. Deja descanso suficiente y revisa la distribución con un profesional.");
  if (!restrictions.length && count >= 4 && !fullBodyFourDays && overlap(focusGroups[0], focusGroups[count - 1]) > 0)
    reasons.push("La última sesión y la primera del siguiente ciclo comparten músculos principales. Deja descanso suficiente entre ellas.");
  reasons.push(...workoutLoadAndDurationReviews(profile, catalog, days));
  if (reasons.length) workoutAdaptations.push({ kind: "review", reasons: [...new Set(reasons)] });
  return {
    structure: `${splitThreeDays ? "Torso · Pierna · Torso" : fullBodyFourDays ? "Cuerpo completo · 4 días" : selectedFiveDays && profile.workoutDistributionFive === "upper_lower_push_pull" ? "Torso · Piernas · Empuje · Tracción · Piernas" : selectedSixDays && profile.workoutDistributionSix === "push_pull_legs" ? "Empuje · Tracción · Piernas · 6 días" : template.name}${restructure || base.some((day) => day.injured.length) ? " · adaptada" : ""}`,
    workoutAdaptations,
    days: orderAutomaticSessions(days, catalog, profile),
  };
}
