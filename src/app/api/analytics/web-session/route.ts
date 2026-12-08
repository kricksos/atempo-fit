import { NextResponse } from "next/server";

import { webSessionRequestSchema } from "@/features/analytics/web-session";
import { getAnalyticsConsent } from "@/lib/analytics-consent";
import { webSessionUsageEnabled } from "@/lib/dashboard-usage-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

async function authorize() {
  if (!webSessionUsageEnabled()) return { response: NextResponse.json({ error: "Usage analytics is disabled." }, { status: 404 }) };
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) return { response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  const db = createAdminClient();
  const { data: consent, error } = await getAnalyticsConsent(db, auth.user.id);
  if (error) {
    console.error("Unable to check web analytics consent", error.message);
    return { response: NextResponse.json({ error: "Unable to check analytics consent." }, { status: 500 }) };
  }
  if (!consent?.accepted) return { response: NextResponse.json({ error: "Analytics consent required." }, { status: 403 }) };
  return { db, userId: auth.user.id };
}

export async function GET() {
  const authorization = await authorize();
  if (authorization.response) return authorization.response;
  return NextResponse.json({ userId: authorization.userId }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const parsed = webSessionRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid usage segment." }, { status: 400 });
  const authorization = await authorize();
  if (authorization.response) return authorization.response;
  if (parsed.data.userId !== authorization.userId) return NextResponse.json({ error: "Account changed." }, { status: 409 });
  const { error } = await authorization.db.from("analytics_events").insert({
    user_id: authorization.userId,
    event_name: "web_usage_segment",
    metadata: { session_id: parsed.data.sessionId, duration_ms: parsed.data.durationMs },
  });
  if (error) {
    console.error("Unable to save web session usage", error.message);
    return NextResponse.json({ error: "Unable to save web usage." }, { status: 500 });
  }
  return new NextResponse(null, { status: 204 });
}
