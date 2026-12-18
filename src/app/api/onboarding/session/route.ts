import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";

const sessionSchema = z.object({ restart: z.boolean().optional() });

export async function POST(request: Request) {
  const parsed = sessionSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid session request." }, { status: 400 });

  try {
    const cookieStore = await cookies();
    const existingToken = cookieStore.get("momentum_onboarding_token")?.value;
    const supabase = createAdminClient();
    if (existingToken && !parsed.data.restart) {
      const existingTokenHash = createHash("sha256").update(existingToken).digest("hex");
      const { data: existingSession, error: existingSessionError } = await supabase
        .from("onboarding_sessions")
        .select("id, status, expires_at")
        .eq("session_token_hash", existingTokenHash)
        .eq("status", "active")
        .maybeSingle();

      if (existingSessionError) {
        console.error("Unable to read existing onboarding session", {
          code: existingSessionError.code,
          message: existingSessionError.message,
        });
        return NextResponse.json({ error: "Unable to check onboarding session." }, { status: 503 });
      }
      if (existingSession && new Date(existingSession.expires_at) > new Date()) {
        return NextResponse.json({ sessionId: existingSession.id, sessionToken: existingToken, expiresAt: existingSession.expires_at }, { status: 200 });
      }
    }

    const sessionToken = randomBytes(32).toString("hex");
    const sessionTokenHash = createHash("sha256")
      .update(sessionToken)
      .digest("hex");
    const { data, error } = await supabase
      .from("onboarding_sessions")
      .insert({ session_token_hash: sessionTokenHash })
      .select("id, expires_at")
      .single();

    if (error) {
      console.error("Unable to create onboarding session", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json(
        { error: "Unable to create onboarding session." },
        { status: 500 },
      );
    }

    const response = NextResponse.json(
      {
        sessionId: data.id,
        sessionToken,
        expiresAt: data.expires_at,
      },
      { status: 201 },
    );
    response.cookies.set("momentum_onboarding_token", sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24,
      path: "/",
    });
    return response;
  } catch (error) {
    console.error("Unable to initialize onboarding session", error);
    return NextResponse.json({ error: "Unable to initialize onboarding session." }, { status: 503 });
  }
}
