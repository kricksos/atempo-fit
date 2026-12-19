export const experienceOptions = ["Nunca he entrenado", "Menos de 1 año", "Entre 1 y 3 años", "Entre 3 y 5 años", "Más de 5 años"] as const;
export const continuityOptions = ["Entreno fuerza de forma regular actualmente", "He entrenado de forma irregular o llevo tiempo sin entrenar"] as const;
export const experienceChoices = [
  { value: "starting_or_returning", group: "beginner", experience: experienceOptions[1], trainingContinuity: continuityOptions[1], label: "Estoy empezando o retomando", description: "No he entrenado fuerza, llevo menos de un año o vuelvo tras una pausa larga." },
  { value: "regular_some_experience", group: "intermediate", experience: experienceOptions[2], trainingContinuity: continuityOptions[0], label: "Entreno con regularidad y tengo algo de experiencia", description: "Llevo entre uno y tres años entrenando fuerza." },
  { value: "regular_multiple_years", group: "experienced", experience: experienceOptions[3], trainingContinuity: continuityOptions[0], label: "Entreno con regularidad desde hace varios años", description: "Llevo más de tres años entrenando fuerza." },
] as const;
export const undisclosedTrainingAnswer = "Prefiero no indicarlo";

export type TrainingExperienceGroup = (typeof experienceChoices)[number]["group"];

export function trainingExperienceGroup(value: unknown): TrainingExperienceGroup | null {
  const choice = experienceChoices.find((option) => option.value === value);
  if (choice) return choice.group;
  if (value === experienceOptions[0] || value === experienceOptions[1]) return "beginner";
  if (value === experienceOptions[2]) return "intermediate";
  if (value === experienceOptions[3] || value === experienceOptions[4]) return "experienced";
  return null;
}

export function sameTrainingExperienceGroup(left: unknown, right: unknown) {
  const leftGroup = trainingExperienceGroup(left);
  const rightGroup = trainingExperienceGroup(right);
  return leftGroup !== null && rightGroup !== null ? leftGroup === rightGroup : left === right;
}

export function experienceChoiceFor(value: unknown) {
  const group = trainingExperienceGroup(value);
  return group ? experienceChoices.find((choice) => choice.group === group) ?? null : null;
}

export function experienceChoiceFromAnswer(value: unknown) {
  return experienceChoices.find((choice) => choice.value === value) ?? null;
}

export function trainingReadinessChoiceFor(experience: unknown, continuity: unknown) {
  const group = trainingExperienceGroup(experience);
  if (group === "beginner" || continuity === continuityOptions[1]) return experienceChoices[0];
  if (continuity !== continuityOptions[0]) return null;
  return group ? experienceChoices.find((choice) => choice.group === group) ?? null : null;
}

export function trainingProfileForReadinessChoice(value: unknown, previousExperience?: unknown) {
  const choice = experienceChoiceFromAnswer(value);
  if (!choice) return null;
  const previousGroup = trainingExperienceGroup(previousExperience);
  const experience = choice.group === "beginner" && previousGroup && previousGroup !== "beginner" && typeof previousExperience === "string"
    ? previousExperience
    : choice.experience;
  return { experience, trainingContinuity: choice.trainingContinuity };
}

export function advancedTrainingReadiness(profile: { experience: unknown; training_continuity?: unknown }): "ready" | "unknown" | "not_ready" {
  const experienceGroup = trainingExperienceGroup(profile.experience);
  if (!experienceGroup || !continuityOptions.some((option) => option === profile.training_continuity)) return "unknown";
  if (experienceGroup !== "experienced" ||
      profile.training_continuity !== continuityOptions[0]) return "not_ready";
  return "ready";
}
