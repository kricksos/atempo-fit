export function estimateStrengthSeconds(exercises: Array<{ name?: string; sets: number; restSeconds: number }>) {
  return 5 * 60 + exercises.reduce((total, exercise) =>
    total + 45 + exercise.sets * (/\ba un(?:a)? (?:pierna|brazo|mano)\b/i.test(exercise.name ?? "") ||
      ["Elevación lateral de pierna tumbado", "Zancada atrás con mochila"].includes(exercise.name ?? "") ? 90 : 45) +
    Math.max(0, exercise.sets - 1) * exercise.restSeconds, 0);
}
