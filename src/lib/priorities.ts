export const priorityOptions = ["Pecho", "Espalda", "Hombros", "Bíceps", "Tríceps", "Piernas", "Glúteos", "Core"] as const;

export function priorityQuestionDescription(description: string, injuries: unknown): string {
  if (!Array.isArray(injuries) || !injuries.some((injury) => injury !== "Ninguna")) return description;
  return `${description} Si tienes una lesión, elige otras zonas y consulta a un profesional antes de entrenar.`;
}

export function togglePrioritySelection(selected: string[], value: string): string[] | null {
  if (value === "Ninguna") return ["Ninguna"];
  const current = selected.filter((item) => item !== "Ninguna");
  if (current.includes(value)) return current.filter((item) => item !== value);
  return current.length >= 2 ? null : [...current, value];
}

const priorityLabelToTags: Record<string, string[]> = {
  Pecho: ["pecho"],
  Espalda: ["espalda"],
  Hombros: ["hombros"],
  Brazos: ["biceps", "triceps"],
  Bíceps: ["biceps"],
  Tríceps: ["triceps"],
  Piernas: ["piernas"],
  Glúteos: ["gluteos"],
  Core: ["core"],
};

export function priorityTagsFromLabels(labels: unknown): string[] {
  const values = Array.isArray(labels) ? labels : [];
  return [...new Set(values.flatMap((label) => priorityLabelToTags[String(label)] ?? []))];
}

export function priorityLabelsFromTags(tags: unknown): string[] {
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string")) {
    throw new Error("Las prioridades guardadas no son válidas.");
  }
  const labels = priorityOptions.filter((label) => priorityLabelToTags[label].some((tag) => tags.includes(tag)));
  if (tags.some((tag) => !labels.some((label) => priorityLabelToTags[label].includes(tag)))) {
    throw new Error("Las prioridades guardadas no son válidas.");
  }
  return [...labels];
}
