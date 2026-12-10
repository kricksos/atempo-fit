import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePremiumApi } from "@/lib/premium-access-server";
import { sameFoodRestrictions } from "@/lib/food-restrictions";
import { generateInitialPlan, parsePlanningProfile } from "@/features/planning/engine";

const requestSchema = z.object({
  mealCount: z.number().int().min(3).max(6).optional(),
  preserveFoods: z.boolean().optional(),
}).default({});

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return "Unable to regenerate nutrition.";
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").sort() : [];
}

function sameArray(left: unknown, right: unknown) {
  return JSON.stringify(stringArray(left)) === JSON.stringify(stringArray(right));
}

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: authData } = await authClient.auth.getUser();
  if (!authData.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const denied = await requirePremiumApi(authData.user.id);
  if (denied) return denied;

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Meal count must be between 3 and 6." }, { status: 400 });

  try {
    const supabase = createAdminClient();
    const { data: profile, error: profileError } = await supabase.from("profiles").select("*").eq("user_id", authData.user.id).single();
    if (profileError || !profile) return NextResponse.json({ error: "Complete your profile first." }, { status: 400 });

    const mealCount = parsed.data.mealCount ?? profile.meal_count ?? 4;
    const preserveFoods = parsed.data.preserveFoods === true;
    const { data: nutritionPlan, error: planReadError } = await supabase.from("nutrition_plans").select("id").eq("user_id", authData.user.id).eq("active", true).maybeSingle();
    if (planReadError) throw planReadError;
    const [oldVersionResult, latestVersionResult] = nutritionPlan ? await Promise.all([
      supabase.from("nutrition_plan_versions").select("id, profile_snapshot, meal_count, calories, protein_grams, carbs_grams, fats_grams").eq("nutrition_plan_id", nutritionPlan.id).eq("active", true).maybeSingle(),
      supabase.from("nutrition_plan_versions").select("version_number").eq("nutrition_plan_id", nutritionPlan.id).order("version_number", { ascending: false }).limit(1).maybeSingle(),
    ]) : [{ data: null, error: null }, { data: null, error: null }];
    if (oldVersionResult.error) throw oldVersionResult.error;
    if (latestVersionResult.error) throw latestVersionResult.error;
    const oldVersion = oldVersionResult.data;
    const latestVersion = latestVersionResult.data;
    const currentSnapshot = oldVersion?.profile_snapshot as Record<string, unknown> | null;
    if (preserveFoods && oldVersion && (profile.nutrition_plan_review_needed ||
        !sameFoodRestrictions(currentSnapshot?.food_restrictions, profile.food_restrictions) ||
        currentSnapshot?.diet_preference !== profile.diet_preference)) {
      return NextResponse.json({ code: "nutrition_review_required", error: "Revisa tu dieta para aplicar las restricciones y cambios pendientes antes de conservar los alimentos." }, { status: 409 });
    }
    const effectiveInputsChanged = !currentSnapshot
      || !sameArray(currentSnapshot.food_restrictions, profile.food_restrictions)
      || !sameArray(currentSnapshot.meals_out_slots, profile.meals_out_slots)
      || currentSnapshot.meal_count !== mealCount
      || currentSnapshot.diet_preference !== profile.diet_preference
      || currentSnapshot.primary_goal !== profile.primary_goal
      || Number(currentSnapshot.current_weight_kg) !== Number(profile.current_weight_kg);
    if (oldVersion && !effectiveInputsChanged && !profile.nutrition_plan_review_needed) {
      return NextResponse.json({ regenerated: false, unchanged: true, type: "nutrition", message: "La dieta ya refleja tus datos actuales." });
    }
    const { data: currentMeals, error: currentMealsError } = preserveFoods && oldVersion
      ? await supabase.from("nutrition_meals").select("id, meal_order, target_calories").eq("nutrition_plan_version_id", oldVersion.id).order("meal_order")
      : { data: [], error: null };
    if (currentMealsError) throw currentMealsError;
    const currentMealIds = (currentMeals ?? []).map((meal) => meal.id);
    const { data: currentItems, error: currentItemsError } = preserveFoods && currentMealIds.length
      ? await supabase.from("nutrition_meal_items").select("meal_id, food_id, quantity_grams, role, alternative_group, substitution_group, weight_basis").in("meal_id", currentMealIds)
      : { data: [], error: null };
    if (currentItemsError) throw currentItemsError;
    const currentMealByOrder = new Map((currentMeals ?? []).map((meal) => [meal.meal_order, meal]));
    const plan = generateInitialPlan(parsePlanningProfile({ ...profile, meal_count: mealCount }));
    const { data: run, error: runError } = await supabase.from("plan_generation_runs").insert({ user_id: authData.user.id, run_type: "manual_regeneration", status: "pending", input_snapshot: { ...profile, meal_count: mealCount }, engine_version: "rules-v1" }).select("id").single();
    if (runError || !run) throw runError ?? new Error("Unable to start nutrition generation.");
    const newPlan = nutritionPlan ? null : await supabase.from("nutrition_plans").insert({ user_id: authData.user.id, name: "Orientación nutricional inicial" }).select("id").single();
    if (newPlan?.error) throw newPlan.error;
    const planId = nutritionPlan?.id ?? newPlan?.data?.id;
    if (!planId) throw new Error("Unable to find or create nutrition plan.");
    const { data: version, error: versionError } = await supabase.from("nutrition_plan_versions").insert({ nutrition_plan_id: planId, generation_run_id: run.id, version_number: (latestVersion?.version_number ?? 0) + 1, profile_snapshot: { ...profile, meal_count: mealCount }, calories: plan.calories, protein_grams: plan.proteinGrams, carbs_grams: plan.carbsGrams, fats_grams: plan.fatsGrams, meal_count: plan.mealCount, precision_mode: "precise", reason: "restriction_change", active: false }).select("id").single();
    if (versionError || !version) throw versionError ?? new Error("Unable to create nutrition version.");

    const foodNames = [...new Set(plan.meals.flatMap((meal) => meal.items.map((item) => item.name)))];
    const { data: foods, error: foodsError } = await supabase.from("foods_catalog").select("id, name").in("name", foodNames);
    if (foodsError || !foods) throw foodsError ?? new Error("Food catalog is empty.");
    const foodByName = new Map(foods.map((food) => [food.name, food.id]));
    for (const [index, meal] of plan.meals.entries()) {
      const { data: savedMeal, error: mealError } = await supabase.from("nutrition_meals").insert({ nutrition_plan_version_id: version.id, name: meal.name, meal_order: index + 1, suggested_time: meal.suggestedTime, target_calories: meal.targetCalories }).select("id").single();
      if (mealError || !savedMeal) throw mealError ?? new Error("Unable to create meal.");
      const currentMeal = currentMealByOrder.get(index + 1);
      const existingItems = (currentItems ?? []).filter((item) => item.meal_id === currentMeal?.id);
      const isMealOutside = meal.name.toLowerCase().includes("fuera de casa");
      const existingScale = currentMeal && currentMeal.target_calories > 0 ? meal.targetCalories / currentMeal.target_calories : 1;
      const items = preserveFoods && currentMeal && existingItems.length > 0 && !isMealOutside
        ? existingItems.map((item) => ({
            meal_id: savedMeal.id,
            food_id: item.food_id,
            quantity_grams: Math.max(1, Math.round(item.quantity_grams * existingScale)),
            role: item.role,
            alternative_group: item.alternative_group,
            substitution_group: item.substitution_group,
            weight_basis: item.weight_basis,
          }))
        : meal.items.map((item) => ({ meal_id: savedMeal.id, food_id: foodByName.get(item.name)!, quantity_grams: item.quantityGrams, role: item.role, alternative_group: item.alternativeGroup ?? null, substitution_group: item.alternativeGroup ?? null, weight_basis: item.weightBasis }));
      if (items.some((item) => !item.food_id)) throw new Error("Generated food is missing from catalog.");
      const { error: itemsError } = await supabase.from("nutrition_meal_items").insert(items);
      if (itemsError) throw itemsError;
    }

    if (oldVersion) {
      const { error: deactivateError } = await supabase.from("nutrition_plan_versions").update({ active: false }).eq("id", oldVersion.id);
      if (deactivateError) throw deactivateError;
    }
    const { error: activateError } = await supabase.from("nutrition_plan_versions").update({ active: true }).eq("id", version.id);
    if (activateError) throw activateError;
    const { error: completionError } = await supabase.from("plan_generation_runs").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", run.id);
    if (completionError) throw completionError;
    const { data: updatedProfile, error: updateError } = await supabase.from("profiles").update({ nutrition_plan_review_needed: false, updated_at: new Date().toISOString() }).eq("user_id", authData.user.id).eq("updated_at", profile.updated_at).select("user_id").maybeSingle();
    if (updateError) throw updateError;
    if (!updatedProfile) return NextResponse.json({ error: "Se ha generado la dieta, pero tus datos han cambiado durante el proceso. Revisa tu perfil y tu dieta." }, { status: 409 });
    return NextResponse.json({ regenerated: true, type: "nutrition", mealCount: plan.mealCount });
  } catch (error) {
    console.error("Unable to regenerate nutrition", errorMessage(error));
    return NextResponse.json({ error: errorMessage(error) }, { status: 500 });
  }
}
