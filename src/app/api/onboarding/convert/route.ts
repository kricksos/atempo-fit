import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { restrictionsFromInjuryLabels } from "@/lib/injuries";
import { foodRestrictionsFromLabels } from "@/lib/food-restrictions";
import { priorityOptions, priorityTagsFromLabels } from "@/lib/priorities";
import { fiveDayDistributions, fourDayDistributions, sixDayDistributions, workoutDistributions } from "@/lib/workout-distribution";
import { equipmentForOnboarding } from "@/lib/exercise-equipment";
import { normalizeTrainingPlace } from "@/lib/training-place";
import { continuityOptions, trainingProfileForReadinessChoice, undisclosedTrainingAnswer } from "@/lib/training-experience";

const convertSchema = z.object({
  sessionToken: z.string().min(32).optional(),
  resumeConversion: z.boolean().optional(),
});

type OnboardingAnswer = {
  question_key: string;
  answer_value: unknown;
};

function answerMap(answers: OnboardingAnswer[]) {
  return new Map(answers.map((answer) => [answer.question_key, answer.answer_value]));
}

function textValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function numericValue(value: unknown) {
  return typeof value === "number" ? value : Number(value);
}

function normalizeSex(value: unknown) {
  return textValue(value) === "Mujer" ? "female" : "male";
}

function firstNumber(value: unknown, fallback: number) {
  const match = textValue(value).match(/\d+/);
  return match ? Number(match[0]) : fallback;
}

function stringValues(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item !== "Ninguna") : [];
}

export async function POST(request: Request) {
  const parsedBody = convertSchema.safeParse(await request.json().catch(() => null));

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid onboarding session." }, { status: 400 });
  }

  const authClient = await createClient();
  const { data: authData } = await authClient.auth.getUser();

  if (!authData.user) {
    return NextResponse.json({ converted: false });
  }

  const cookieStore = await cookies();
  const sessionToken = parsedBody.data.sessionToken ?? cookieStore.get("momentum_onboarding_token")?.value;

  try {
    const supabase = createAdminClient();
    const userId = authData.user.id;
    const { data: existingProfile, error: existingProfileError } = await supabase.from("profiles").select("user_id, current_weight_kg, workout_planning_mode").eq("user_id", userId).maybeSingle();
    if (existingProfileError) return NextResponse.json({ error: "Unable to check existing profile." }, { status: 500 });

    const { data: pendingSession, error: pendingError } = await supabase
      .from("onboarding_sessions")
      .select("id, status, expires_at, auth_user_id, converted_user_id")
      .eq("status", "completed")
      .eq("converted_user_id", userId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (pendingError) return NextResponse.json({ error: "Unable to check pending onboarding." }, { status: 500 });

    if (existingProfile && !pendingSession) {
      if (sessionToken || parsedBody.data.resumeConversion) {
        const convertedQuery = supabase
          .from("onboarding_sessions")
          .select("id")
          .eq("status", "converted")
          .eq("converted_user_id", userId)
          .gt("expires_at", new Date().toISOString());
        const { data: convertedSession, error: convertedError } = sessionToken
          ? await convertedQuery.eq("session_token_hash", createHash("sha256").update(sessionToken).digest("hex")).maybeSingle()
          : await convertedQuery.order("started_at", { ascending: false }).limit(1).maybeSingle();
        if (convertedError) return NextResponse.json({ error: "Unable to check completed onboarding." }, { status: 500 });
        if (convertedSession) {
          const { data: plan, error: planError } = await supabase.from("workout_plans").select("id").eq("user_id", userId).limit(1).maybeSingle();
          if (planError) return NextResponse.json({ error: "Unable to check initial plan." }, { status: 500 });
          if (!plan) {
            const response = NextResponse.json({ converted: true, planningMode: existingProfile.workout_planning_mode });
            response.cookies.delete("momentum_onboarding_token");
            return response;
          }
        }
      }
      return NextResponse.json({ converted: false, profileExists: true });
    }

    const sessionQuery = supabase
      .from("onboarding_sessions")
      .select("id, status, expires_at, auth_user_id, converted_user_id")
      .eq("status", "completed");
    const { data: session, error: sessionError } = sessionToken
      ? await sessionQuery.eq("session_token_hash", createHash("sha256").update(sessionToken).digest("hex")).maybeSingle()
      : pendingSession
        ? { data: pendingSession, error: null }
        : await sessionQuery.eq("auth_user_id", userId).order("started_at", { ascending: false }).limit(1).maybeSingle();

    if (sessionError) return NextResponse.json({ error: "Unable to read onboarding session." }, { status: 500 });
    if (!session || (session.auth_user_id && session.auth_user_id !== userId) || (session.converted_user_id && session.converted_user_id !== userId) || (session.converted_user_id !== userId && new Date(session.expires_at) <= new Date())) {
      return NextResponse.json({ error: "Onboarding session is invalid or expired." }, { status: sessionToken ? 401 : 409 });
    }

    const { data: answers, error: answersError } = await supabase
      .from("onboarding_answers")
      .select("question_key, answer_value")
      .eq("onboarding_session_id", session.id);

    if (answersError || !answers) {
      return NextResponse.json({ error: "Unable to read onboarding answers." }, { status: 500 });
    }

    const values = answerMap(answers);
    const trainingReadiness = trainingProfileForReadinessChoice(values.get("training_readiness"), values.get("experience"));
    const trainingContinuity = trainingReadiness?.trainingContinuity ?? values.get("training_continuity");
    const experience = trainingReadiness?.experience ?? values.get("experience");
    const continuity = z.enum([...continuityOptions, undisclosedTrainingAnswer]).optional().safeParse(trainingContinuity);
    if (!continuity.success) return NextResponse.json({ error: "Revisa tu continuidad de entrenamiento." }, { status: 400 });
    const priorities = z.union([z.tuple([z.literal("Ninguna")]), z.array(z.enum([...priorityOptions, "Brazos"])).max(2)]).optional().safeParse(values.get("priorities"));
    if (!priorities.success) return NextResponse.json({ error: "Selecciona como máximo dos prioridades válidas." }, { status: 400 });
    const distribution = z.enum(workoutDistributions).optional().safeParse(values.get("workout_distribution"));
    if (!distribution.success) return NextResponse.json({ error: "Revisa la distribución de entrenamiento seleccionada." }, { status: 400 });
    const distributionFour = z.enum(fourDayDistributions).optional().safeParse(values.get("workout_distribution_four"));
    if (!distributionFour.success) return NextResponse.json({ error: "Revisa la distribución de cuatro días seleccionada." }, { status: 400 });
    const distributionFive = z.enum(fiveDayDistributions).optional().safeParse(values.get("workout_distribution_five"));
    if (!distributionFive.success) return NextResponse.json({ error: "Revisa la distribución de cinco días seleccionada." }, { status: 400 });
    const distributionSix = z.enum(sixDayDistributions).optional().safeParse(values.get("workout_distribution_six"));
    if (!distributionSix.success) return NextResponse.json({ error: "Revisa la distribución de seis días seleccionada." }, { status: 400 });
    const trainingPlace = normalizeTrainingPlace(values.get("training_place"));
    if (!trainingPlace) return NextResponse.json({ error: "Indica dónde entrenas." }, { status: 400 });
    let trainingEquipment;
    try {
      trainingEquipment = equipmentForOnboarding(trainingPlace, values.get("training_equipment"));
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "El material indicado no es válido." }, { status: 400 });
    }
    const profile = {
      user_id: authData.user.id,
      name: textValue(authData.user.user_metadata?.name) || "Usuario Atempo Fit",
      sex: normalizeSex(values.get("sex")),
      age: numericValue(values.get("age")),
      height_cm: numericValue(values.get("height")),
      current_weight_kg: numericValue(values.get("weight")),
      target_weight_kg: values.get("target_weight") ? numericValue(values.get("target_weight")) : null,
      primary_goal: textValue(values.get("goal")),
      diet_preference: textValue(values.get("diet")) || "Omnívoro",
      experience: textValue(experience),
      training_continuity: continuity.data === undisclosedTrainingAnswer ? null : continuity.data ?? null,
      daily_activity: textValue(values.get("daily_activity")),
      sleep_hours: 8, // Legacy NOT NULL field retained for schema compatibility only.
      sleep_quality: "not_provided",
      stress_level: "not_provided",
      days_per_week: firstNumber(values.get("days_per_week"), 3),
      session_duration_minutes: firstNumber(values.get("session_duration"), 60),
      meal_count: firstNumber(values.get("meal_count"), 4),
      training_place: trainingPlace,
      training_equipment: trainingEquipment,
      workout_planning_mode: textValue(values.get("workout_planning_mode")) === "Manual" ? "manual" : "auto",
      workout_distribution: firstNumber(values.get("days_per_week"), 3) === 3 && textValue(values.get("workout_planning_mode")) !== "Manual" ? distribution.data ?? "full_body" : "full_body",
      workout_distribution_four: firstNumber(values.get("days_per_week"), 3) === 4 && textValue(values.get("workout_planning_mode")) !== "Manual" ? distributionFour.data ?? "automatic" : "automatic",
      workout_distribution_five: firstNumber(values.get("days_per_week"), 3) === 5 && textValue(values.get("workout_planning_mode")) !== "Manual" ? distributionFive.data ?? "automatic" : "automatic",
      workout_distribution_six: firstNumber(values.get("days_per_week"), 3) === 6 && textValue(values.get("workout_planning_mode")) !== "Manual" ? distributionSix.data ?? "automatic" : "automatic",
      restrictions: restrictionsFromInjuryLabels(values.get("injuries")),
      food_restrictions: foodRestrictionsFromLabels(values.get("food_restrictions")),
      priorities: priorityTagsFromLabels(priorities.data),
      disliked_foods: stringValues(values.get("disliked_foods")),
      preferred_meal_styles: stringValues(values.get("preferred_meal_styles")),
      meals_out_slots: [],
    };

    if (
      !profile.primary_goal ||
      !profile.experience ||
      !profile.daily_activity ||
      !Number.isInteger(profile.age) ||
      profile.age < 18 ||
      profile.age > 120 ||
      !Number.isFinite(profile.height_cm) ||
      profile.height_cm < 80 ||
      profile.height_cm > 250 ||
      !Number.isFinite(profile.current_weight_kg) ||
      profile.current_weight_kg < 20 ||
      profile.current_weight_kg > 400 ||
      (profile.target_weight_kg !== null && (!Number.isFinite(profile.target_weight_kg) || profile.target_weight_kg < 20 || profile.target_weight_kg > 400)) ||
      profile.days_per_week < 2 ||
      profile.days_per_week > 6 ||
      profile.session_duration_minutes < 30 ||
      profile.session_duration_minutes > 180 ||
      profile.meal_count < 3 ||
      profile.meal_count > 6
    ) {
      return NextResponse.json({ error: "Revisa los datos numéricos de tu cuestionario y vuelve a intentarlo." }, { status: 400 });
    }

    if (authData.user.email) {
      const { error: accountError } = await supabase.from("users").upsert(
        { id: userId, email: authData.user.email },
        { onConflict: "id", ignoreDuplicates: true },
      );
      if (accountError) {
        console.error("Unable to restore account record before onboarding conversion", {
          code: accountError.code,
          message: accountError.message,
        });
        return NextResponse.json({ error: "Unable to restore account record." }, { status: 503 });
      }
    }

    const { data: conversionResult, error: conversionError } = await supabase.rpc("convert_onboarding_session", {
      p_session_id: session.id,
      p_user_id: userId,
      p_profile: profile,
      p_consent_version: textValue(authData.user.user_metadata?.consent_version) || "1.0",
      p_consent_language: textValue(authData.user.user_metadata?.consent_language) || "es",
    });
    if (conversionError) {
      console.error("Unable to atomically convert onboarding", {
        code: conversionError.code,
        message: conversionError.message,
        details: conversionError.details,
        hint: conversionError.hint,
      });
      return NextResponse.json({ error: "Unable to complete onboarding conversion." }, { status: 503 });
    }

    if (conversionResult === "expired" || conversionResult === "invalid_session") {
      return NextResponse.json({ error: "Onboarding session is invalid or expired." }, { status: sessionToken ? 401 : 409 });
    }
    if (conversionResult === "consent_withdrawn") {
      return NextResponse.json({ error: "Required consent has been withdrawn." }, { status: 409 });
    }
    if (conversionResult === "user_missing") {
      return NextResponse.json({ error: "Unable to find the account for this onboarding." }, { status: 409 });
    }
    const planningMode = conversionResult === "converted:manual" ? "manual" : conversionResult === "converted:auto" ? "auto" : null;
    if (!planningMode) {
      console.error("Unexpected onboarding conversion result", conversionResult);
      return NextResponse.json({ error: "Unable to complete onboarding conversion." }, { status: 503 });
    }

    const response = NextResponse.json({ converted: true, planningMode });
    response.cookies.delete("momentum_onboarding_token");
    return response;
  } catch (error) {
    console.error("Unable to convert onboarding", error);
    return NextResponse.json({ error: "Unable to complete onboarding conversion." }, { status: 503 });
  }
}
