import { redirect } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { foodRestrictionLabelsFromRestrictions } from "@/lib/food-restrictions";
import { NutritionManagement } from "@/components/nutrition-management";
import { getPremiumAccess } from "@/lib/premium-access-server";

function reasonLabel(reason: string) {
  const labels: Record<string, string> = {
    onboarding: "Plan inicial",
    restriction_change: "Cambio de restricciones",
    progress_adjustment: "Ajuste por evolución",
    goal_change: "Cambio de objetivo",
    equipment_change: "Cambio de contexto",
    injury_change: "Adaptación por lesión",
  };
  return labels[reason] ?? "Actualización del plan";
}

function snapshotString(snapshot: unknown, key: string) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return "";
  const value = (snapshot as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

function snapshotArray(snapshot: unknown, key: string) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return [];
  const value = (snapshot as Record<string, unknown>)[key];
  return Array.isArray(value) ? value : [];
}

function goalLabel(value: string) {
  const labels: Record<string, string> = {
    "Ganar masa muscular": "Ganancia muscular",
    "Perder grasa": "Pérdida de grasa",
    "Recomposición corporal": "Recomposición corporal",
    "Mantener peso": "Mantenimiento",
  };
  return labels[value] ?? (value || "Plan personalizado");
}

function loadError(section: "home" | "active", error: unknown) {
  console.error("No se pudieron cargar las dietas:", error);
  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-8 text-[#172f3b]">
    <section role="alert" className="mx-auto max-w-2xl rounded-[1.75rem] border border-[#e9dedb] bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">No hemos podido cargar tus dietas</h1>
      <p className="mt-3 text-sm leading-6 text-[#526e75]">No podemos comprobar tu dieta activa ni su historial en este momento. Inténtalo de nuevo.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={section === "active" ? "/nutrition/builder?section=active" : "/nutrition/builder"} className="inline-flex min-h-11 items-center rounded-full bg-[#b6503c] px-4 text-sm font-semibold text-white">Volver a intentar</a>
        <a href="/dashboard?tab=nutrition" className="inline-flex min-h-11 items-center rounded-full border border-[#eadbd6] px-4 text-sm font-semibold text-[#79574e]">Volver a nutrición</a>
      </div>
    </section>
  </main>;
}

export default async function NutritionBuilderPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) redirect("/login");
  if (!await getPremiumAccess(auth.user.id)) redirect("/dashboard?tab=nutrition");

  const db = createAdminClient();
  const section = (await searchParams).section === "active" ? "active" : "home";
  const { data: nutritionPlan, error: planError } = await db.from("nutrition_plans").select("id, name").eq("user_id", auth.user.id).eq("active", true).maybeSingle();
  if (planError) return loadError(section, planError);

  const fields = "id, version_number, calories, protein_grams, carbs_grams, fats_grams, meal_count, profile_snapshot, reason, active, created_at";
  const result = nutritionPlan
    ? await db.from("nutrition_plan_versions").select(fields, { count: "exact" }).eq("nutrition_plan_id", nutritionPlan.id).order("version_number", { ascending: false }).limit(12)
    : null;
  if (result && (result.error || !result.data || result.count === null)) return loadError(section, result.error ?? new Error("No se recibió el historial de dietas completo."));
  const versions = [...(result?.data ?? [])];
  if (nutritionPlan && !versions.some((version) => version.active)) {
    const { data: active, error: activeError } = await db.from("nutrition_plan_versions").select(fields).eq("nutrition_plan_id", nutritionPlan.id).eq("active", true).maybeSingle();
    if (activeError) return loadError(section, activeError);
    if (active) versions.push(active);
  }
  const history = versions.map((version) => ({ id: version.id, active: version.active, versionNumber: version.version_number, calories: version.calories, proteinGrams: version.protein_grams, carbsGrams: version.carbs_grams, fatsGrams: version.fats_grams, mealCount: version.meal_count, goal: goalLabel(snapshotString(version.profile_snapshot, "primary_goal")), reason: reasonLabel(version.reason), createdAt: version.created_at, restrictions: foodRestrictionLabelsFromRestrictions(snapshotArray(version.profile_snapshot, "food_restrictions")).filter((restriction) => restriction !== "Ninguna") }));
  const activeVersion = versions.find((version) => version.active);
  return <NutritionManagement planName={activeVersion ? snapshotString(activeVersion.profile_snapshot, "manual_name") || nutritionPlan?.name || null : null} activeVersion={history.find((version) => version.active) ?? null} versions={history} historyTruncated={(result?.count ?? 0) > versions.length} initialSection={section} />;
}
