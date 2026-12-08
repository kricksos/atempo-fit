import type { createAdminClient } from "@/lib/supabase/admin";

export async function getAnalyticsConsent(db: ReturnType<typeof createAdminClient>, userId: string) {
  return db.from("user_consents").select("accepted")
    .eq("user_id", userId).eq("consent_type", "analytics")
    .order("accepted_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
}
