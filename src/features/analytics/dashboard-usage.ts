import { z } from "zod";

export const dashboardSections = ["overview", "training", "nutrition", "progress"] as const;
export type DashboardSection = (typeof dashboardSections)[number];

export const dashboardUsageSchema = z.object({
  sessionId: z.string().uuid(),
  section: z.enum(dashboardSections),
  durationMs: z.number().int().min(1).max(60000),
}).strict();

export type DashboardUsageSegment = z.infer<typeof dashboardUsageSchema>;

export const dashboardAnalyticsSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("view") }).strict(),
  dashboardUsageSchema.extend({ type: z.literal("segment") }),
]);

export type UsageEnvironment = {
  now: () => number;
  visible: () => boolean;
  subscribe: (type: "visibilitychange" | "pagehide" | "pageshow", listener: () => void) => () => void;
  every: (callback: () => void) => () => void;
};

export function browserDashboardUsageEnvironment(): UsageEnvironment {
  return {
    now: () => performance.now(),
    visible: () => document.visibilityState === "visible",
    subscribe: (type, listener) => {
      const target = type === "visibilitychange" ? document : window;
      target.addEventListener(type, listener);
      return () => target.removeEventListener(type, listener);
    },
    every: (callback) => {
      const timer = window.setInterval(callback, 30000);
      return () => window.clearInterval(timer);
    },
  };
}

export function trackVisibleTime(
  send: (durationMs: number) => void,
  environment: UsageEnvironment,
) {
  let startedAt: number | null = environment.visible() ? environment.now() : null;
  let hiddenByPage = false;
  function flush() {
    if (startedAt === null) return;
    const now = environment.now();
    const durationMs = Math.min(60000, Math.max(0, Math.floor(now - startedAt)));
    startedAt = now;
    if (durationMs > 0) send(durationMs);
  }
  const unsubscribeVisibility = environment.subscribe("visibilitychange", () => {
    if (environment.visible() && !hiddenByPage) {
      if (startedAt === null) startedAt = environment.now();
    }
    else { flush(); startedAt = null; }
  });
  const unsubscribePageHide = environment.subscribe("pagehide", () => {
    flush();
    startedAt = null;
    hiddenByPage = true;
  });
  const unsubscribePageShow = environment.subscribe("pageshow", () => {
    hiddenByPage = false;
    if (environment.visible() && startedAt === null) startedAt = environment.now();
  });
  const stopInterval = environment.every(flush);
  return () => {
    flush();
    unsubscribeVisibility();
    unsubscribePageHide();
    unsubscribePageShow();
    stopInterval();
  };
}

export function trackDashboardSection(
  sessionId: string,
  section: DashboardSection,
  send: (segment: DashboardUsageSegment) => void,
  environment: UsageEnvironment,
) {
  return trackVisibleTime((durationMs) => send({ sessionId, section, durationMs }), environment);
}
