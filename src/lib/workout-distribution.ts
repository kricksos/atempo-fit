export const workoutDistributions = ["full_body", "torso_leg_torso"] as const;
export type WorkoutDistribution = typeof workoutDistributions[number];
export const fourDayDistributions = ["automatic", "full_body", "muscle_groups"] as const;
export type FourDayDistribution = typeof fourDayDistributions[number];
export const fiveDayDistributions = ["automatic", "muscle_groups", "upper_lower_push_pull"] as const;
export type FiveDayDistribution = typeof fiveDayDistributions[number];
export const sixDayDistributions = ["automatic", "muscle_groups", "push_pull_legs"] as const;
export type SixDayDistribution = typeof sixDayDistributions[number];

export function isWorkoutDistribution(value: unknown): value is WorkoutDistribution {
  return typeof value === "string" && workoutDistributions.some((distribution) => distribution === value);
}

export function isFourDayDistribution(value: unknown): value is FourDayDistribution {
  return typeof value === "string" && fourDayDistributions.some((distribution) => distribution === value);
}

export function isFiveDayDistribution(value: unknown): value is FiveDayDistribution {
  return typeof value === "string" && fiveDayDistributions.some((distribution) => distribution === value);
}

export function isSixDayDistribution(value: unknown): value is SixDayDistribution {
  return typeof value === "string" && sixDayDistributions.some((distribution) => distribution === value);
}
