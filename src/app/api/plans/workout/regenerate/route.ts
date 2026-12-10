import { NextResponse } from "next/server";
import { z } from "zod";

import { generateInitialPlan, parsePlanningProfile, PlanningAvailabilityError } from "@/features/planning/engine";
import { adaptationGate, adaptationTokenSchema, readOptionalJson } from "@/features/planning/adaptation-gate";
import { canApplyWorkoutAdaptationAutomatically } from "@/features/planning/workout-planner";
import { workoutDaysWithCatalogIds } from "@/features/planning/workout-publication";
import { getPlanningExerciseCatalog } from "@/lib/exercise-catalog";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  try {
    const parsed = z.object({ adaptationToken: adaptationTokenSchema }).safeParse(await readOptionalJson(request));
    if (!parsed.success) return NextResponse.json({ error: "Revisa los datos de actualización de la rutina." }, { status: 400 });
    const db = createAdminClient();
    const { data: profile, error: profileError } = await db.from("profiles").select("*").eq("user_id", auth.user.id).single();
    if (profileError) throw profileError;
    if (!profile) return NextResponse.json({ error: "Complete your profile first." }, { status: 400 });

    const { data: workoutPlan, error: workoutPlanError } = await db.from("workout_plans").select("id").eq("user_id", auth.user.id).eq("active", true).maybeSingle();
    if (workoutPlanError) throw workoutPlanError;
    if (!workoutPlan) return NextResponse.json({ error: "No active workout plan found." }, { status: 400 });
    const [previousResult, latestResult] = await Promise.all([
      db.from("workout_plan_versions").select("id").eq("workout_plan_id", workoutPlan.id).eq("active", true).maybeSingle(),
      db.from("workout_plan_versions").select("version_number").eq("workout_plan_id", workoutPlan.id).order("version_number", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (previousResult.error) throw previousResult.error;
    if (latestResult.error) throw latestResult.error;
    const previousVersion = previousResult.data;
    const latestVersion = latestResult.data;

    const planningProfile = parsePlanningProfile(profile);
    const catalog = await getPlanningExerciseCatalog();
    const generatedPlan = generateInitialPlan(planningProfile, catalog, { allowAdaptation: true, requireCatalog: true });
    const automaticAdaptation = canApplyWorkoutAdaptationAutomatically(planningProfile, catalog, generatedPlan);
    const gate = adaptationGate(generatedPlan, parsed.data.adaptationToken, { scope: "workout-review", userId: auth.user.id, profile, workoutPlan, previousVersion, latestVersion }, automaticAdaptation);
    if (gate) return gate;
    const { data: publication, error: publicationError } = await db.rpc("publish_checkin", {
      p_user_id: auth.user.id,
      p_expected_profile: profile,
      p_profile_update: { ...profile, workout_plan_review_needed: false },
      p_snapshot: profile,
      p_reason: "injury_change",
      p_workout: {
        plan_id: workoutPlan.id,
        version_id: previousVersion?.id ?? null,
        days: workoutDaysWithCatalogIds(generatedPlan.days, catalog),
        adaptations: generatedPlan.workoutAdaptations,
      },
      p_nutrition: null,
    });
    if (publicationError) throw publicationError;
    if (publication === "changed") return NextResponse.json({ error: "Tu perfil o tu rutina han cambiado. Revisa los datos antes de volver a intentarlo." }, { status: 409 });
    if (publication !== "published") throw new Error(`Unexpected workout publication result: ${publication}`);
    return NextResponse.json({ regenerated: true, type: "workout", adaptations: generatedPlan.workoutAdaptations });
  } catch (error) {
    console.error("Unable to regenerate workout", error instanceof Error ? error.message : "Unknown error");
    if (error instanceof PlanningAvailabilityError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "No hemos podido confirmar la actualización. Comprueba tu rutina antes de intentarlo de nuevo." }, { status: 500 });
  }
}