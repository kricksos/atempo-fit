import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";

const completeSchema = z.object({
  sessionToken: z.string().min(32),
});

export async function POST(request: Request) {
  const parsedBody = completeSchema.safeParse(await request.json().catch(() => null));

  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid onboarding session." }, { status: 400 });
  }

  const sessionTokenHash = createHash("sha256")
    .update(parsedBody.data.sessionToken)
    .digest("hex");

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("onboarding_sessions")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("session_token_hash", sessionTokenHash)
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: "Unable to complete onboarding session." }, { status: 500 });
    }
    if (!data) {
      const { data: completed, error: readError } = await supabase.from("onboarding_sessions")
        .select("id")
        .eq("session_token_hash", sessionTokenHash)
        .in("status", ["completed", "converted"])
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      if (readError) return NextResponse.json({ error: "Unable to check onboarding session." }, { status: 500 });
      if (!completed) return NextResponse.json({ error: "Onboarding session is invalid or expired." }, { status: 401 });
    }

    return NextResponse.json({ completed: true });
  } catch (error) {
    console.error("Unable to complete onboarding session", error);
    return NextResponse.json({ error: "Unable to complete onboarding session." }, { status: 503 });
  }
}
