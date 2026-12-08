import { NextResponse } from "next/server";

import { dashboardAnalyticsSchema } from "@/features/analytics/dashboard-usage";
import { getAnalyticsConsent } from "@/lib/analytics-consent";
import { dashboardUsageEnabled } from "@/lib/dashboard-usage-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const parsed = dashboardAnalyticsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid usage segment." }, { status: 400 });
  if (parsed.data.type === "segment" && !dashboardUsageEnabled()) return NextResponse.json({ error: "Usage analytics is disabled." }, { status: 404 });

  const db = createAdminClient();
  const { data: consent, error: consentError } = await getAnalyticsConsent(db, auth.user.id);
  if (consentError) {
    console.error("Unable to check analytics consent", consentError.message);
    return NextResponse.json({ error: "Unable to check analytics consent." }, { status: 500 });
  }
  if (!consent?.accepted) return NextResponse.json({ error: "Analytics consent required." }, { status: 403 });

  const metadata = parsed.data.type === "segment"
    ? { session_id: parsed.data.sessionId, section: parsed.data.section, duration_ms: parsed.data.durationMs }
    : {};
  const { error } = await db.from("analytics_events").insert({
    user_id: auth.user.id,
    event_name: parsed.data.type === "segment" ? "dashboard_usage_segment" : "dashboard_viewed",
    metadata,
  });
  if (error) {
    console.error("Unable to save dashboard usage", error.message);
    return NextResponse.json({ error: "Unable to save dashboard usage." }, { status: 500 });
  }
  return new NextResponse(null, { status: 204 });
}
