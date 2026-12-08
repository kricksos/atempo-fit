import { NavigationLink } from "@/components/navigation-control";

import { AppHeader } from "@/components/app-header";
import { AchievementsWorkspace } from "@/components/achievements-workspace";
import { SecondaryState } from "@/components/secondary-state";
import { unifiedActivityDates, weeklyActivity } from "@/features/gamification/activity";
import { computeGamification, computeStreaks } from "@/features/gamification/xp";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AchievementsPage() {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();

  if (!auth.user) return <SecondaryState kind="session" />;

  const db = createAdminClient();
  const [profileResult, measurementsResult, sessionsResult] = await Promise.all([
    db.from("profiles").select("name, created_at, target_weight_kg").eq("user_id", auth.user.id).maybeSingle(),
    db.from("body_measurements").select("measured_at, weight_kg, waist_cm, chest_cm, arm_cm, thigh_cm").eq("user_id", auth.user.id).order("measured_at", { ascending: true }),
    db.from("workout_sessions").select("completed_at").eq("user_id", auth.user.id).eq("completed", true).order("completed_at", { ascending: true }),
  ]);
  if (profileResult.error || measurementsResult.error || sessionsResult.error) {
    console.error("No se pudieron cargar los datos de logros", profileResult.error ?? measurementsResult.error ?? sessionsResult.error);
    throw new Error("No hemos podido cargar tus logros. Inténtalo de nuevo.");
  }
  const profile = profileResult.data;
  const measurements = measurementsResult.data;
  const sessions = sessionsResult.data;
  const { data: nutritionPlan, error: nutritionError } = await db.from("nutrition_plans").select("id").eq("user_id", auth.user.id).eq("active", true).maybeSingle();
  if (nutritionError) {
    console.error("No se pudo cargar el plan de nutrición para logros", nutritionError);
    throw new Error("No hemos podido cargar tus logros. Inténtalo de nuevo.");
  }
  let nutritionDaysCount = 0;
  let nutritionCompletedDates: string[] = [];
  if (nutritionPlan) {
    const { data: nutritionVersion, error: versionError } = await db.from("nutrition_plan_versions").select("id").eq("nutrition_plan_id", nutritionPlan.id).eq("active", true).maybeSingle();
    if (versionError) {
      console.error("No se pudo cargar la versión de nutrición para logros", versionError);
      throw new Error("No hemos podido cargar tus logros. Inténtalo de nuevo.");
    }
    if (nutritionVersion) {
      const [mealsResult, completionsResult] = await Promise.all([
        db.from("nutrition_meals").select("id").eq("nutrition_plan_version_id", nutritionVersion.id),
        db.from("nutrition_meal_completions").select("meal_id, completed_on").eq("user_id", auth.user.id),
      ]);
      if (mealsResult.error || completionsResult.error) {
        console.error("No se pudieron cargar los registros de nutrición para logros", mealsResult.error ?? completionsResult.error);
        throw new Error("No hemos podido cargar tus logros. Inténtalo de nuevo.");
      }
      const nutritionMeals = mealsResult.data;
      const completions = completionsResult.data;
      const mealCount = nutritionMeals?.length ?? 0;
      const mealsByDate = new Map<string, Set<string>>();
      for (const completion of completions ?? []) {
        if (!completion.completed_on) continue;
        const meals = mealsByDate.get(completion.completed_on) ?? new Set<string>();
        meals.add(completion.meal_id);
        mealsByDate.set(completion.completed_on, meals);
      }
      nutritionCompletedDates = mealCount > 0 ? [...mealsByDate.entries()].filter(([, meals]) => meals.size >= mealCount).map(([date]) => date) : [];
      nutritionDaysCount = nutritionCompletedDates.length;
    }
  }
  const activityDates = unifiedActivityDates([
    ...(sessions ?? []).map((session) => [(session.completed_at ?? "").slice(0, 10)]),
    (measurements ?? []).map((measurement) => measurement.measured_at),
    nutritionCompletedDates,
  ]);
  const { current: currentStreak, best: bestStreak } = computeStreaks(activityDates);
  const weeklyProgress = weeklyActivity(activityDates);
  const firstMeasurement = measurements?.[0];
  const latestMeasurement = measurements?.[measurements.length - 1];
  const gamification = computeGamification({
    workoutSessionsCount: sessions?.length ?? 0,
    measurementsCount: measurements?.length ?? 0,
    bodyMeasurementsCount: (measurements ?? []).filter((measurement) => measurement.waist_cm !== null || measurement.chest_cm !== null || measurement.arm_cm !== null || measurement.thigh_cm !== null).length,
    nutritionDaysCount,
    bestStreak,
    weightDeltaKg: firstMeasurement && latestMeasurement && firstMeasurement.measured_at !== latestMeasurement.measured_at ? latestMeasurement.weight_kg - firstMeasurement.weight_kg : null,
    targetSet: profile?.target_weight_kg !== null && profile?.target_weight_kg !== undefined,
    targetReached: profile?.target_weight_kg !== null && profile?.target_weight_kg !== undefined && latestMeasurement !== undefined && Math.abs(latestMeasurement.weight_kg - profile.target_weight_kg) <= 0.5,
    weeklyActiveDays: weeklyProgress.current.activeDays,
    completedWeeklyGoals: weeklyProgress.completedWeeks,
  });
  const accountName = profile?.name ?? (typeof auth.user.user_metadata?.name === "string" ? auth.user.user_metadata.name : "Mi cuenta");

  return (
    <main className="min-h-screen bg-[#f4f6f8] px-3 py-5 text-[#172f3b] sm:px-7 sm:py-7">
      <div className="mx-auto max-w-6xl">
        <AppHeader email={auth.user.email ?? ""} name={accountName} gamification={{ ...gamification, currentStreak, bestStreak }} />
        <section className="mt-8">
          <NavigationLink href="/dashboard" kind="dashboard">Volver al dashboard</NavigationLink>
          <AchievementsWorkspace summary={{ ...gamification, currentStreak, bestStreak }} />
        </section>
      </div>
    </main>
  );
}
