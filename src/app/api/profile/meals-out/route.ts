import { NextResponse } from "next/server";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requirePremiumApi } from "@/lib/premium-access-server";
import { sameFoodRestrictions } from "@/lib/food-restrictions";

const slots = ["breakfast", "mid_morning", "lunch", "afternoon_snack", "dinner"] as const;
const requestSchema = z.object({ slots: z.array(z.enum(slots)) });

export async function PATCH(request: Request) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const denied = await requirePremiumApi(auth.user.id);
  if (denied) return denied;

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid meal slots." }, { status: 400 });

  const db = createAdminClient();
  const [{ data: profile, error: profileError }, { data: nutritionPlan, error: planError }] = await Promise.all([
    db.from("profiles").select("food_restrictions, nutrition_plan_review_needed, updated_at").eq("user_id", auth.user.id).single(),
    db.from("nutrition_plans").select("id").eq("user_id", auth.user.id).eq("active", true).maybeSingle(),
  ]);
  if (profileError || !profile) return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  if (planError) return NextResponse.json({ error: "No se ha podido comprobar la dieta activa." }, { status: 500 });

  const { data: activeVersion, error: versionError } = nutritionPlan
    ? await db.from("nutrition_plan_versions").select("profile_snapshot").eq("nutrition_plan_id", nutritionPlan.id).eq("active", true).maybeSingle()
    : { data: null, error: null };
  if (versionError) return NextResponse.json({ error: "No se ha podido comprobar la versión de tu dieta." }, { status: 500 });
  const snapshot = activeVersion?.profile_snapshot as Record<string, unknown> | null;
  const nutritionReviewNeeded = profile.nutrition_plan_review_needed || Boolean(nutritionPlan && !sameFoodRestrictions(snapshot?.food_restrictions, profile.food_restrictions));
  const { data: updated, error: updateError } = await db.from("profiles").update({ meals_out_slots: parsed.data.slots, nutrition_plan_review_needed: nutritionReviewNeeded, updated_at: new Date().toISOString() }).eq("user_id", auth.user.id).eq("updated_at", profile.updated_at).select("user_id").maybeSingle();
  if (updateError) return NextResponse.json({ error: "Unable to save meal slots." }, { status: 500 });
  if (!updated) return NextResponse.json({ error: "Tus datos han cambiado. Actualiza la página y vuelve a intentarlo." }, { status: 409 });

  return NextResponse.json({ saved: true });
}