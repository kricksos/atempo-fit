import type { Json } from "@/types/database.generated";
import { dashboardUsageSchema, type DashboardSection } from "@/features/analytics/dashboard-usage";
import { webSessionSegmentSchema } from "@/features/analytics/web-session";

type AnalyticsEvent = {
  event_name: string;
  user_id: string | null;
  created_at: string;
  metadata?: Json;
};

type Consent = { user_id: string; accepted: boolean };
type EventName = "dashboard_viewed" | "workout_started" | "workout_completed" | "weight_logged";

export type AnalyticsPeriod = {
  visits: number;
  dashboardUsers: number;
  trainedUsers: number;
  completed: number;
  averageWorkoutMinutes: number | null;
  workoutsWithDuration: number;
  dashboardUsage: {
    sessions: number;
    averageMs: number | null;
    sectionMs: Record<DashboardSection, number>;
  };
  webUsage: { sessions: number; averageMs: number | null };
  previousVisits: number;
  previousDashboardUsers: number;
  previousTrainedUsers: number;
  previousCompleted: number;
  byEvent: Record<EventName, number>;
};

export type AnalyticsSummary = {
  consentedUsers: number;
  dashboardUsageEnabled: boolean;
  webSessionUsageEnabled: boolean;
  periods: Record<7 | 30, AnalyticsPeriod>;
};

export function buildAdminAnalytics(events: AnalyticsEvent[], orderedConsents: Consent[], now: number, dashboardUsageEnabled = false, webSessionUsageEnabled = false): AnalyticsSummary {
  const consentByUser = new Map<string, boolean>();
  for (const consent of orderedConsents) {
    if (!consentByUser.has(consent.user_id)) consentByUser.set(consent.user_id, consent.accepted);
  }
  const eligibleEvents = events.filter((event) => event.user_id !== null && consentByUser.get(event.user_id) === true);
  const summarize = (start: number, end: number, includeEnd: boolean) => {
    const subset = eligibleEvents.filter((event) => {
      const time = Date.parse(event.created_at);
      return time >= start && (includeEnd ? time <= end : time < end);
    });
    const byEvent = {
      dashboard_viewed: 0,
      workout_started: 0,
      workout_completed: 0,
      weight_logged: 0,
    };
    const trainedUsers = new Set<string>();
    const dashboardUsers = new Set<string>();
    let workoutMinutes = 0;
    let workoutsWithDuration = 0;
    const usageSessions = new Set<string>();
    const webSessions = new Set<string>();
    let webUsageMs = 0;
    const sectionMs: Record<DashboardSection, number> = { overview: 0, training: 0, nutrition: 0, progress: 0 };
    for (const event of subset) {
      if (event.event_name === "dashboard_viewed" || event.event_name === "workout_started" || event.event_name === "workout_completed" || event.event_name === "weight_logged") {
        byEvent[event.event_name]++;
      }
      if (event.event_name === "dashboard_viewed" && event.user_id !== null) dashboardUsers.add(event.user_id);
      if (event.event_name === "workout_completed" && event.user_id !== null) trainedUsers.add(event.user_id);
      if (event.event_name === "workout_completed" && event.metadata && typeof event.metadata === "object" && !Array.isArray(event.metadata)) {
        const duration = event.metadata.duration_minutes;
        if (typeof duration === "number" && Number.isInteger(duration) && duration >= 1 && duration <= 600) {
          workoutMinutes += duration;
          workoutsWithDuration++;
        }
      }
      if (event.event_name === "dashboard_usage_segment" && event.user_id !== null && event.metadata && typeof event.metadata === "object" && !Array.isArray(event.metadata)) {
        const parsed = dashboardUsageSchema.safeParse({
          sessionId: event.metadata.session_id,
          section: event.metadata.section,
          durationMs: event.metadata.duration_ms,
        });
        if (parsed.success) {
          usageSessions.add(`${event.user_id}:${parsed.data.sessionId}`);
          sectionMs[parsed.data.section] += parsed.data.durationMs;
        }
      }
      if (event.event_name === "web_usage_segment" && event.user_id !== null && event.metadata && typeof event.metadata === "object" && !Array.isArray(event.metadata)) {
        const parsed = webSessionSegmentSchema.safeParse({
          sessionId: event.metadata.session_id,
          durationMs: event.metadata.duration_ms,
        });
        if (parsed.success) {
          webSessions.add(`${event.user_id}:${parsed.data.sessionId}`);
          webUsageMs += parsed.data.durationMs;
        }
      }
    }
    const totalMs = Object.values(sectionMs).reduce((total, value) => total + value, 0);
    return {
      byEvent,
      dashboardUsers: dashboardUsers.size,
      trainedUsers: trainedUsers.size,
      averageWorkoutMinutes: workoutsWithDuration ? workoutMinutes / workoutsWithDuration : null,
      workoutsWithDuration,
      dashboardUsage: {
        sessions: usageSessions.size,
        averageMs: usageSessions.size ? totalMs / usageSessions.size : null,
        sectionMs,
      },
      webUsage: { sessions: webSessions.size, averageMs: webSessions.size ? webUsageMs / webSessions.size : null },
    };
  };
  const period = (days: 7 | 30): AnalyticsPeriod => {
    const start = now - days * 86400000;
    const current = summarize(start, now, true);
    const previous = summarize(start - days * 86400000, start, false);
    return {
      visits: current.byEvent.dashboard_viewed,
      dashboardUsers: current.dashboardUsers,
      trainedUsers: current.trainedUsers,
      completed: current.byEvent.workout_completed,
      averageWorkoutMinutes: current.averageWorkoutMinutes,
      workoutsWithDuration: current.workoutsWithDuration,
      dashboardUsage: current.dashboardUsage,
      webUsage: current.webUsage,
      previousVisits: previous.byEvent.dashboard_viewed,
      previousDashboardUsers: previous.dashboardUsers,
      previousTrainedUsers: previous.trainedUsers,
      previousCompleted: previous.byEvent.workout_completed,
      byEvent: current.byEvent,
    };
  };
  return {
    consentedUsers: [...consentByUser.values()].filter(Boolean).length,
    dashboardUsageEnabled,
    webSessionUsageEnabled,
    periods: { 7: period(7), 30: period(30) },
  };
}
