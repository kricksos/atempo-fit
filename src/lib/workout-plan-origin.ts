export type WorkoutPlanOrigin = "automatic" | "manual";

export function workoutPlanOrigin(source: string | null, snapshot: Record<string, unknown> | null): WorkoutPlanOrigin | null {
  if (!source) return null;
  if (source === "auto" || Array.isArray(snapshot?.workout_adaptations)) return "automatic";
  if ((source === "manual" || source === "copied") && snapshot && !("workout_adaptations" in snapshot)) return "manual";
  return null;
}
