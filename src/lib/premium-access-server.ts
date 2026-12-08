import { NextResponse } from "next/server";

import { hasPremiumAccess, type PremiumGift } from "@/features/subscription/gifts";
import { normalizeSubscriptionPlan, normalizeSubscriptionStatus } from "@/features/subscription/plans";
import { getCurrentPremiumGift } from "@/lib/premium-gifts-server";
import { createAdminClient } from "@/lib/supabase/admin";

type SubscriptionProfile = {
  subscription_plan: string;
  subscription_status: string;
  subscription_renews_at: string | null;
  subscription_auto_renew?: boolean;
};

export function profileHasPremium(profile: SubscriptionProfile | null, now: number, gift: PremiumGift | null = null) {
  return profile !== null && hasPremiumAccess(
    normalizeSubscriptionPlan(profile.subscription_plan),
    normalizeSubscriptionStatus(profile.subscription_status),
    profile.subscription_renews_at,
    gift,
    now,
    profile.subscription_auto_renew,
  );
}

export async function getPremiumAccess(userId: string) {
  const { data, error } = await createAdminClient().from("profiles")
    .select("subscription_plan, subscription_status, subscription_renews_at, subscription_auto_renew")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return profileHasPremium(data, Date.now(), await getCurrentPremiumGift(userId));
}

export async function requirePremiumApi(userId: string) {
  try {
    if (await getPremiumAccess(userId)) return null;
    return NextResponse.json({ error: "Esta función requiere una suscripción Premium." }, { status: 403 });
  } catch (error) {
    console.error("No se pudo comprobar el acceso Premium", error);
    return NextResponse.json({ error: "No hemos podido comprobar tu suscripción. Inténtalo de nuevo." }, { status: 503 });
  }
}
