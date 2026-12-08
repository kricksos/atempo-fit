"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { browserDashboardUsageEnvironment, trackVisibleTime } from "@/features/analytics/dashboard-usage";
import { measuresWebPath, nextWebSession, storedWebSessionSchema } from "@/features/analytics/web-session";
import { createClient } from "@/lib/supabase/client";

const storageKey = "atempo_web_analytics_session";
const consentChangeEvent = "atempo-analytics-consent-changed";
const authorizationSchema = z.object({ userId: z.string().uuid() });

function clearSession() {
  try { sessionStorage.removeItem(storageKey); }
  catch (error) { console.error("Unable to clear web analytics session", error); }
}

export function WebSessionTracker() {
  const pathname = usePathname();
  const [revision, setRevision] = useState(0);
  const allowed = useRef(false);

  useEffect(() => {
    function consentChanged() {
      allowed.current = false;
      clearSession();
      setRevision((value) => value + 1);
    }
    window.addEventListener(consentChangeEvent, consentChanged);
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(consentChangeEvent);
    if (channel) channel.onmessage = consentChanged;
    let knownUserId: string | null | undefined;
    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id ?? null;
      if (event === "INITIAL_SESSION") {
        knownUserId = userId;
      } else if ((event === "SIGNED_IN" || event === "SIGNED_OUT") && userId !== knownUserId) {
        knownUserId = userId;
        allowed.current = false;
        clearSession();
        setRevision((value) => value + 1);
      }
    });
    return () => {
      window.removeEventListener(consentChangeEvent, consentChanged);
      channel?.close();
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!pathname || !measuresWebPath(pathname)) return;
    let cancelled = false;
    let stop: () => void = () => {};
    const controller = new AbortController();
    allowed.current = false;

    async function start() {
      const response = await fetch("/api/analytics/web-session", { cache: "no-store", signal: controller.signal });
      if (cancelled) return;
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        clearSession();
        return;
      }
      if (!response.ok) {
        console.error("Unable to authorize web analytics", response.status);
        return;
      }
      const parsed = authorizationSchema.safeParse(await response.json());
      if (!parsed.success) {
        console.error("Invalid web analytics authorization response");
        return;
      }
      if (cancelled) return;
      allowed.current = true;
      const userId = parsed.data.userId;
      function send(durationMs: number) {
        if (!allowed.current || cancelled) return;
        let sessionId: string;
        try {
          const raw = sessionStorage.getItem(storageKey);
          let previous = null;
          if (raw) {
            const parsedSession = storedWebSessionSchema.safeParse(JSON.parse(raw));
            if (parsedSession.success) previous = parsedSession.data;
            else console.error("Invalid stored web analytics session");
          }
          const current = nextWebSession(previous, userId, Date.now(), durationMs, () => crypto.randomUUID());
          sessionStorage.setItem(storageKey, JSON.stringify(current));
          sessionId = current.sessionId;
        } catch (error) {
          console.error("Unable to maintain web analytics session", error);
          allowed.current = false;
          stop();
          return;
        }
        void fetch("/api/analytics/web-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, sessionId, durationMs }),
          keepalive: true,
        }).then((result) => {
          if (cancelled) return;
          if (result.status === 401 || result.status === 403 || result.status === 404 || result.status === 409) {
            allowed.current = false;
            clearSession();
            stop();
            if (result.status === 409) setRevision((value) => value + 1);
          } else if (!result.ok) console.error("Unable to record web analytics", result.status);
        }).catch((error: unknown) => console.error("Unable to record web analytics", error));
      }
      stop = trackVisibleTime(send, browserDashboardUsageEnvironment());
    }

    void start().catch((error: unknown) => {
      if (!controller.signal.aborted) console.error("Unable to start web analytics", error);
    });
    return () => {
      stop();
      cancelled = true;
      allowed.current = false;
      controller.abort();
    };
  }, [pathname, revision]);

  return null;
}
