import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { foodRestrictionsFromLabels } from "@/lib/food-restrictions";
import { restrictionsFromInjuryLabels } from "@/lib/injuries";
import { priorityOptions, priorityTagsFromLabels } from "@/lib/priorities";
import { generateInitialPlan, parsePlanningProfile, PlanningAvailabilityError } from "@/features/planning/engine";
import { adaptationTokenSchema } from "@/features/planning/adaptation-gate";
import { canApplyWorkoutAdaptationAutomatically } from "@/features/planning/workout-planner";
import { workoutDaysWithCatalogIds } from "@/features/planning/workout-publication";
import { gymEquipmentPreset, isExerciseEquipment } from "@/lib/exercise-equipment";
import { normalizeTrainingPlace } from "@/lib/training-place";
import { fiveDayDistributions, fourDayDistributions, isFiveDayDistribution, isFourDayDistribution, isSixDayDistribution, isWorkoutDistribution, sixDayDistributions, workoutDistributions } from "@/lib/workout-distribution";
import { getPlanningExerciseCatalog } from "@/lib/exercise-catalog";
import { continuityOptions, experienceOptions, techniqueOptions } from "@/lib/training-experience";
import { requirePremiumApi } from "@/lib/premium-access-server";

const checkinSchema = z.object({
  goal: z.string().min(1),
  experience: z.enum(experienceOptions).optional(),
  trainingContinuity: z.enum(continuityOptions).nullable().optional(),
  trainingTechnique: z.enum(techniqueOptions).nullable().optional(),
  daysPerWeek: z.number().int().min(2).max(6),
  workoutDistribution: z.enum(workoutDistributions).optional(),
  workoutDistributionFour: z.enum(fourDayDistributions).optional(),
  workoutDistributionFive: z.enum(fiveDayDistributions).optional(),
  workoutDistributionSix: z.enum(sixDayDistributions).optional(),
  sessionDuration: z.number().int().min(30).max(180),
  trainingPlace: z.preprocess((value) => normalizeTrainingPlace(value) ?? value, z.enum(["Casa", "Gimnasio", "Mixto"])),
  trainingEquipment: z.array(z.string().refine(isExerciseEquipment, "Material desconocido")).nullable().optional(),
  foodRestrictions: z.array(z.string()).default([]),
  injuries: z.array(z.string()),
  priorities: z.array(z.enum(priorityOptions)).max(2).optional(),
  selfReport: z.enum(["bien", "actualizar"]),
  mode: z.enum(["workout", "nutrition", "general"]).default("general"),
  confirm: z.boolean().default(false),
  proposalToken: adaptationTokenSchema,
}).superRefine((value, ctx) => {
  if (value.mode !== "nutrition" && value.trainingPlace !== "Gimnasio" && value.trainingEquipment == null) {
    ctx.addIssue({ code: "custom", path: ["trainingEquipment"], message: "Indica el material disponible." });
  }
});

function sameSet(a: string[], b: string[]) {
  const left = [...a].sort();
  const right = [...b].sort();
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: authData } = await authClient.auth.getUser();
  if (!authData.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const parsed = checkinSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Revisa los datos de la revisión, incluido el material disponible." }, { status: 400 });
  if (parsed.data.mode !== "workout") {
    const denied = await requirePremiumApi(authData.user.id);
    if (denied) return denied;
  }

  const supabase = createAdminClient();
  const userId = authData.user.id;
  let writesStarted = false;

  try {
    const { data: profile, error: profileReadError } = await supabase.from("profiles").select("*").eq("user_id", userId).single();
    if (profileReadError) throw profileReadError;
    if (!profile) return NextResponse.json({ error: "Complete your profile first." }, { status: 400 });

    const currentRestrictions = Array.isArray(profile.restrictions) ? (profile.restrictions as string[]) : [];
    const currentFoodRestrictions = Array.isArray(profile.food_restrictions) ? (profile.food_restrictions as string[]) : [];
    const updateWorkout = parsed.data.mode !== "nutrition";
    const updateNutrition = parsed.data.mode !== "workout";
    if (profile.workout_distribution !== undefined && !isWorkoutDistribution(profile.workout_distribution)) {
      return NextResponse.json({ error: "La distribución de entrenamiento guardada no es válida." }, { status: 400 });
    }
    if (profile.workout_distribution_four !== undefined && !isFourDayDistribution(profile.workout_distribution_four)) {
      return NextResponse.json({ error: "La distribución de cuatro días guardada no es válida." }, { status: 400 });
    }
    if (profile.workout_distribution_five !== undefined && !isFiveDayDistribution(profile.workout_distribution_five)) {
      return NextResponse.json({ error: "La distribución de cinco días guardada no es válida." }, { status: 400 });
    }
    if (profile.workout_distribution_six !== undefined && !isSixDayDistribution(profile.workout_distribution_six)) {
      return NextResponse.json({ error: "La distribución de seis días guardada no es válida." }, { status: 400 });
    }
    const currentDistribution = profile.workout_distribution ?? "full_body";
    const nextDistribution = updateWorkout ? parsed.data.workoutDistribution ?? currentDistribution : currentDistribution;
    const distributionChanged = updateWorkout && nextDistribution !== currentDistribution;
    const currentDistributionFour = profile.workout_distribution_four ?? "automatic";
    const nextDistributionFour = updateWorkout ? parsed.data.workoutDistributionFour ?? currentDistributionFour : currentDistributionFour;
    const distributionFourChanged = updateWorkout && nextDistributionFour !== currentDistributionFour;
    const currentDistributionFive = profile.workout_distribution_five ?? "automatic";
    const nextDistributionFive = updateWorkout ? parsed.data.workoutDistributionFive ?? currentDistributionFive : currentDistributionFive;
    const distributionFiveChanged = updateWorkout && nextDistributionFive !== currentDistributionFive;
    const currentDistributionSix = profile.workout_distribution_six ?? "automatic";
    const nextDistributionSix = updateWorkout ? parsed.data.workoutDistributionSix ?? currentDistributionSix : currentDistributionSix;
    const distributionSixChanged = updateWorkout && nextDistributionSix !== currentDistributionSix;
    const nextRestrictions = updateWorkout ? restrictionsFromInjuryLabels(parsed.data.injuries) : currentRestrictions;
    const nextFoodRestrictions = updateNutrition ? foodRestrictionsFromLabels(parsed.data.foodRestrictions) : currentFoodRestrictions;
    const currentPriorities = Array.isArray(profile.priorities) && profile.priorities.every((item) => typeof item === "string") ? profile.priorities : null;
    if (!currentPriorities) return NextResponse.json({ error: "Las prioridades guardadas no son válidas." }, { status: 400 });
    const nextPriorities = updateWorkout && parsed.data.priorities !== undefined ? priorityTagsFromLabels(parsed.data.priorities) : currentPriorities;
    const prioritiesChanged = updateWorkout && !sameSet(currentPriorities, nextPriorities);

    // Compare against the same fallbacks the check-in page pre-fills, so an unset field doesn't look like a false "change".
    const goalChanged = (profile.primary_goal ?? "") !== parsed.data.goal;
    const daysChanged = updateWorkout && (profile.days_per_week ?? 3) !== parsed.data.daysPerWeek;
    const nextExperience = updateWorkout ? parsed.data.experience ?? profile.experience : profile.experience;
    const nextContinuity = updateWorkout && parsed.data.trainingContinuity !== undefined ? parsed.data.trainingContinuity : profile.training_continuity;
    const nextTechnique = updateWorkout && parsed.data.trainingTechnique !== undefined ? parsed.data.trainingTechnique : profile.training_technique;
    const experienceChanged = updateWorkout && nextExperience !== profile.experience;
    const continuityChanged = updateWorkout && nextContinuity !== profile.training_continuity;
    const techniqueChanged = updateWorkout && nextTechnique !== profile.training_technique;
    const durationChanged = updateWorkout && (profile.session_duration_minutes ?? 60) !== parsed.data.sessionDuration;
    const currentPlace = normalizeTrainingPlace(profile.training_place ?? "Gimnasio");
    if (!currentPlace) return NextResponse.json({ error: "El lugar de entrenamiento guardado no es válido." }, { status: 400 });
    const placeChanged = currentPlace !== parsed.data.trainingPlace;
    if (parsed.data.mode === "nutrition" && placeChanged) {
      return NextResponse.json({ error: "Revisa el lugar y el material desde la revisión de entrenamiento." }, { status: 400 });
    }
    const currentEquipment = Array.isArray(profile.training_equipment) && profile.training_equipment.every((item) => typeof item === "string" && isExerciseEquipment(item)) ? profile.training_equipment : null;
    const nextEquipment = parsed.data.mode === "nutrition" ? currentEquipment
      : parsed.data.trainingPlace === "Gimnasio" ? gymEquipmentPreset()
        : parsed.data.trainingEquipment ?? currentEquipment;
    const equipmentChanged = nextEquipment !== null && (currentEquipment === null || !sameSet(currentEquipment, nextEquipment));
    const restrictionsChanged = !sameSet(currentRestrictions, nextRestrictions);
    const foodRestrictionsChanged = !sameSet(currentFoodRestrictions, nextFoodRestrictions);
    const structuralChange = goalChanged || experienceChanged || continuityChanged || techniqueChanged || daysChanged || distributionChanged || distributionFourChanged || distributionFiveChanged || distributionSixChanged || durationChanged || placeChanged || equipmentChanged || restrictionsChanged || foodRestrictionsChanged || prioritiesChanged ||
      (updateNutrition && profile.nutrition_plan_review_needed) || (updateWorkout && profile.workout_plan_review_needed);
    const changed = [
      goalChanged ? "objetivo" : null,
      experienceChanged ? "experiencia de entrenamiento" : null,
      continuityChanged ? "continuidad del entrenamiento" : null,
      techniqueChanged ? "autoevaluación técnica" : null,
      daysChanged ? "días de entrenamiento" : null,
      distributionChanged || distributionFourChanged || distributionFiveChanged || distributionSixChanged ? "distribución de entrenamiento" : null,
      durationChanged ? "duración de la sesión" : null,
      placeChanged ? "lugar de entreno" : null,
      equipmentChanged ? "material disponible" : null,
      foodRestrictionsChanged ? "alergias/intolerancias alimentarias" : null,
      restrictionsChanged ? "lesiones/molestias" : null,
      prioritiesChanged ? "prioridades musculares" : null,
    ].filter((value): value is string => Boolean(value));

    const recommendation = restrictionsChanged ? "review_health" : "update_plan";
    if (!parsed.data.confirm && parsed.data.selfReport === "bien") {
      return NextResponse.json({ action: "recommendation", recommendation: "keep_plan", changed, structuralChange });
    }
    if (!parsed.data.confirm && parsed.data.selfReport === "actualizar" && !updateWorkout) {
      return NextResponse.json({ action: "recommendation", recommendation, changed, structuralChange });
    }

    const updatedProfile = {
      ...profile,
      primary_goal: parsed.data.goal,
      experience: nextExperience,
      training_continuity: nextContinuity,
      training_technique: nextTechnique,
      days_per_week: updateWorkout ? parsed.data.daysPerWeek : profile.days_per_week,
      workout_distribution: nextDistribution,
      workout_distribution_four: nextDistributionFour,
      workout_distribution_five: nextDistributionFive,
      workout_distribution_six: nextDistributionSix,
      session_duration_minutes: updateWorkout ? parsed.data.sessionDuration : profile.session_duration_minutes,
      training_place: parsed.data.trainingPlace,
      training_equipment: nextEquipment,
      restrictions: nextRestrictions,
      food_restrictions: nextFoodRestrictions,
      priorities: nextPriorities,
    };
    function profileUpdate(pendingSelected = false, publishing = false) {
      return {
        primary_goal: updatedProfile.primary_goal,
        experience: updatedProfile.experience,
        training_continuity: updatedProfile.training_continuity,
        training_technique: updatedProfile.training_technique,
        days_per_week: updatedProfile.days_per_week,
        workout_distribution: updatedProfile.workout_distribution,
        workout_distribution_four: updatedProfile.workout_distribution_four,
        workout_distribution_five: updatedProfile.workout_distribution_five,
        workout_distribution_six: updatedProfile.workout_distribution_six,
        session_duration_minutes: updatedProfile.session_duration_minutes,
        training_place: updatedProfile.training_place,
        training_equipment: updatedProfile.training_equipment,
        restrictions: updatedProfile.restrictions,
        food_restrictions: updatedProfile.food_restrictions,
        priorities: updatedProfile.priorities,
        workout_plan_review_needed: publishing && updateWorkout ? false : updatedProfile.workout_plan_review_needed || (!updateWorkout && goalChanged) || (pendingSelected && updateWorkout),
        nutrition_plan_review_needed: publishing && updateNutrition ? false : updatedProfile.nutrition_plan_review_needed || (!updateNutrition && goalChanged) || (pendingSelected && updateNutrition),
      };
    }
    async function saveProfile(pendingSelected = false) {
      writesStarted = true;
      const { data, error } = await supabase.rpc("publish_checkin", {
        p_user_id: userId, p_expected_profile: profile, p_profile_update: profileUpdate(pendingSelected),
        p_snapshot: {}, p_reason: "goal_change", p_workout: null, p_nutrition: null,
      });
      if (error) throw error;
      if (data === "changed") return false;
      if (data !== "profile_updated") throw new Error(`Unexpected check-in profile result: ${data}`);
      return true;
    }

    if (parsed.data.selfReport === "bien") {
      if (parsed.data.proposalToken) return NextResponse.json({ error: "Tu plan o tus datos han cambiado. Revisa las respuestas de nuevo." }, { status: 409 });
      if (!await saveProfile(Boolean(structuralChange))) return NextResponse.json({ error: "Tu perfil ha cambiado. Revisa las respuestas de nuevo." }, { status: 409 });
      return NextResponse.json({ action: structuralChange ? "profile_updated_plan_kept" : "no_change", changed });
    }

    const { data: workoutPlan, error: workoutPlanError } = await supabase.from("workout_plans").select("id").eq("user_id", userId).eq("active", true).maybeSingle();
    if (workoutPlanError) throw workoutPlanError;
    const { data: nutritionPlan, error: nutritionPlanError } = await supabase.from("nutrition_plans").select("id").eq("user_id", userId).eq("active", true).maybeSingle();
    if (nutritionPlanError) throw nutritionPlanError;
    if ((updateWorkout && !workoutPlan) || (updateNutrition && !nutritionPlan)) {
      if (updateWorkout && workoutPlan && updateNutrition && !nutritionPlan) {
        return NextResponse.json({ error: "No hay un plan de nutrición activo. Para actualizar tu rutina, usa la revisión de entrenamiento." }, { status: 400 });
      }
      if (!parsed.data.confirm) return NextResponse.json({ action: "recommendation", recommendation: "profile_only", changed, structuralChange });
      if (parsed.data.proposalToken) return NextResponse.json({ error: "El plan activo ha cambiado. Revisa las respuestas de nuevo." }, { status: 409 });
      if (!await saveProfile(true)) return NextResponse.json({ error: "Tu perfil ha cambiado. Revisa las respuestas de nuevo." }, { status: 409 });
      return NextResponse.json({ action: "profile_updated_only", changed });
    }

    const { data: currentWorkoutVersion, error: currentWorkoutVersionError } = updateWorkout && workoutPlan
      ? await supabase.from("workout_plan_versions").select("id, version_number").eq("workout_plan_id", workoutPlan.id).eq("active", true).maybeSingle()
      : { data: null, error: null };
    if (currentWorkoutVersionError) throw currentWorkoutVersionError;
    const { data: currentNutritionVersion, error: currentNutritionVersionError } = updateNutrition && nutritionPlan
      ? await supabase.from("nutrition_plan_versions").select("id, version_number, meal_count").eq("nutrition_plan_id", nutritionPlan.id).eq("active", true).maybeSingle()
      : { data: null, error: null };
    if (currentNutritionVersionError) throw currentNutritionVersionError;
    if ((updateWorkout && !currentWorkoutVersion) || (updateNutrition && !currentNutritionVersion)) {
      if (updateWorkout && currentWorkoutVersion && updateNutrition && !currentNutritionVersion) {
        return NextResponse.json({ error: "No hay una versión activa del plan de nutrición. Para actualizar tu rutina, usa la revisión de entrenamiento." }, { status: 400 });
      }
      if (!parsed.data.confirm) return NextResponse.json({ action: "recommendation", recommendation: "profile_only", changed, structuralChange });
      if (parsed.data.proposalToken) return NextResponse.json({ error: "El plan activo ha cambiado. Revisa las respuestas de nuevo." }, { status: 409 });
      if (!await saveProfile(true)) return NextResponse.json({ error: "Tu perfil ha cambiado. Revisa las respuestas de nuevo." }, { status: 409 });
      return NextResponse.json({ action: "profile_updated_only", changed });
    }

    const reason = goalChanged ? "goal_change" : placeChanged || equipmentChanged ? "equipment_change" : restrictionsChanged ? "injury_change" : "goal_change";
    const { data: latestMeasurement, error: measurementError } = await supabase
      .from("body_measurements")
      .select("measured_at, weight_kg, waist_cm, chest_cm, arm_cm, thigh_cm")
      .eq("user_id", userId)
      .order("measured_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (measurementError) throw measurementError;
    const progressSnapshot = latestMeasurement ? {
      measured_at: latestMeasurement.measured_at,
      weight_kg: latestMeasurement.weight_kg,
      waist_cm: latestMeasurement.waist_cm,
      chest_cm: latestMeasurement.chest_cm,
      arm_cm: latestMeasurement.arm_cm,
      thigh_cm: latestMeasurement.thigh_cm,
    } : null;
    const profileForEngine = {
      ...updatedProfile,
      current_weight_kg: latestMeasurement?.weight_kg ?? updatedProfile.current_weight_kg,
      meal_count: currentNutritionVersion?.meal_count ?? updatedProfile.meal_count ?? 4,
    };
    const planningProfile = parsePlanningProfile(profileForEngine);
    const workoutCatalog = updateWorkout ? await getPlanningExerciseCatalog() : [];
    const generatedPlan = generateInitialPlan(planningProfile, workoutCatalog, { allowAdaptation: updateWorkout, requireCatalog: updateWorkout });
    const automaticAdaptation = updateWorkout && !parsed.data.proposalToken &&
      canApplyWorkoutAdaptationAutomatically(planningProfile, workoutCatalog, generatedPlan, currentRestrictions.length > 0);
    if (updateWorkout && !automaticAdaptation) {
      const proposalToken = createHash("sha256").update(JSON.stringify({
        scope: "checkin", userId, mode: parsed.data.mode, profile, profileForEngine, progressSnapshot,
        workoutVersion: currentWorkoutVersion?.id, nutritionVersion: currentNutritionVersion?.id, generatedPlan,
      })).digest("hex");
      const adaptationNotes = generatedPlan.workoutAdaptations.flatMap((item) =>
        item.kind === "coverage" ? [`Sin ejercicio principal programado para: ${item.missingGroups.join(", ")}.`] :
          item.kind === "review" ? item.reasons :
            [`${item.dayName}: no se han podido incluir ${item.unfilled.join(", ")}.`]);
      const proposal = { action: "recommendation", recommendation: "activate_workout", changed, structuralChange, proposalToken, days: generatedPlan.days, adaptationNotes };
      if (!parsed.data.confirm) return NextResponse.json(proposal);
      if (parsed.data.proposalToken !== proposalToken) {
        return NextResponse.json({ ...proposal, error: "La propuesta ha cambiado. Comprueba la nueva rutina antes de activarla." }, { status: 409 });
      }
    }
    const workoutDays = updateWorkout ? workoutDaysWithCatalogIds(generatedPlan.days, workoutCatalog) : [];
    writesStarted = true;
    const { data: publication, error: publicationError } = await supabase.rpc("publish_checkin", {
      p_user_id: userId,
      p_expected_profile: profile,
      p_profile_update: profileUpdate(false, true),
      p_snapshot: { ...profileForEngine, progress_snapshot: progressSnapshot },
      p_reason: reason,
      p_workout: updateWorkout && workoutPlan && currentWorkoutVersion ? {
        plan_id: workoutPlan.id,
        version_id: currentWorkoutVersion.id,
        days: workoutDays,
        adaptations: generatedPlan.workoutAdaptations,
      } : null,
      p_nutrition: updateNutrition && nutritionPlan && currentNutritionVersion ? {
        plan_id: nutritionPlan.id,
        version_id: currentNutritionVersion.id,
        calories: generatedPlan.calories,
        proteinGrams: generatedPlan.proteinGrams,
        carbsGrams: generatedPlan.carbsGrams,
        fatsGrams: generatedPlan.fatsGrams,
        mealCount: generatedPlan.mealCount,
        meals: generatedPlan.meals,
      } : null,
    });
    if (publicationError) throw publicationError;
    if (publication === "changed") return NextResponse.json({ error: "Tu perfil, tus medidas o tu plan han cambiado. Revisa las respuestas de nuevo." }, { status: 409 });
    if (publication !== "published") throw new Error(`Unexpected check-in publication result: ${publication}`);

    return NextResponse.json({ action: updateWorkout && updateNutrition ? "regenerated_both" : updateWorkout ? "regenerated_workout" : "regenerated_nutrition", changed, reason, structure: generatedPlan.structure, calories: updateNutrition ? generatedPlan.calories : null, adaptations: updateWorkout ? generatedPlan.workoutAdaptations : [] });
  } catch (error) {
    console.error("Unable to process check-in", error instanceof Error ? error.message : "Unknown error");
    if (writesStarted) return NextResponse.json({ error: "No hemos podido confirmar la actualización. Comprueba tu perfil y tu plan antes de intentarlo de nuevo." }, { status: 500 });
    if (error instanceof PlanningAvailabilityError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "No hemos podido preparar tu revisión. Inténtalo de nuevo." }, { status: 500 });
  }
}
