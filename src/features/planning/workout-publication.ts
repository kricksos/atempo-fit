import type { PlanningCatalogExercise } from "@/lib/exercise-catalog";
import type { GeneratedPlan } from "./engine";

export function workoutDaysWithCatalogIds(days: GeneratedPlan["days"], catalog: PlanningCatalogExercise[]) {
  const exerciseByName = new Map(catalog.map((exercise) => [exercise.name, exercise.id]));
  return days.map((day) => ({
    ...day,
    exercises: day.exercises.map((exercise) => {
      const exerciseId = exerciseByName.get(exercise.name);
      if (!exerciseId) throw new Error("Generated exercise is missing its catalog identifier.");
      return { ...exercise, exercise_id: exerciseId };
    }),
  }));
}
