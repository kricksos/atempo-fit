import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { AnalyticsPanel } from "../src/components/admin-analytics";
import { buildAdminAnalytics } from "../src/features/admin/analytics";
import type { Json } from "../src/types/database.generated";

const now = Date.parse("2026-12-05T12:00:00Z");
const day = 86400000;
const event = (user_id: string | null, event_name: string, daysAgo: number, metadata?: Json) => ({
  user_id, event_name, created_at: new Date(now - daysAgo * day).toISOString(), metadata,
});
const analytics = buildAdminAnalytics([
  event("yes", "dashboard_viewed", 0),
  event("yes", "dashboard_viewed", 1),
  event("yes", "workout_completed", 7, { duration_minutes: 20 }),
  event("yes", "workout_completed", 1, { duration_minutes: 40 }),
  event("yes", "workout_completed", 8),
  event("yes", "weight_logged", 60),
  event("yes", "dashboard_viewed", -1),
  event("no", "workout_completed", 1, { duration_minutes: 600 }),
  event("missing", "workout_completed", 1),
  event(null, "workout_completed", 1),
], [
  { user_id: "yes", accepted: true },
  { user_id: "no", accepted: false },
  { user_id: "no", accepted: true },
], now);
assert.equal(analytics.consentedUsers, 1);
assert.deepEqual(analytics.periods[7], {
  visits: 2, dashboardUsers: 1, trainedUsers: 1, completed: 2,
  averageWorkoutMinutes: 30, workoutsWithDuration: 2,
  dashboardUsage: { sessions: 0, averageMs: null, sectionMs: { overview: 0, training: 0, nutrition: 0, progress: 0 } },
  webUsage: { sessions: 0, averageMs: null },
  previousVisits: 0, previousDashboardUsers: 0, previousTrainedUsers: 1, previousCompleted: 1,
  byEvent: { dashboard_viewed: 2, workout_started: 0, workout_completed: 2, weight_logged: 0 },
});
assert.equal(analytics.periods[30].completed, 3);
assert.equal(analytics.periods[30].trainedUsers, 1);
const durationCases = buildAdminAnalytics([
  event("yes", "workout_completed", 1, { duration_minutes: 1 }),
  event("yes", "workout_completed", 1, { duration_minutes: 600 }),
  event("yes", "workout_completed", 1, { duration_minutes: 0 }),
  event("yes", "workout_completed", 1, { duration_minutes: 601 }),
  event("yes", "workout_completed", 1, { duration_minutes: 1.5 }),
  event("yes", "workout_completed", 1, { duration_minutes: "30" }),
  event("yes", "workout_completed", 1, []),
  event("yes", "dashboard_viewed", 1, { duration_minutes: 50 }),
  event("no", "workout_completed", 1, { duration_minutes: 600 }),
], [{ user_id: "yes", accepted: true }, { user_id: "no", accepted: false }], now);
assert.equal(durationCases.periods[7].averageWorkoutMinutes, 300.5);
assert.equal(durationCases.periods[7].workoutsWithDuration, 2);
const empty = buildAdminAnalytics([], [], now);
assert.equal(empty.periods[30].averageWorkoutMinutes, null);
const markup = renderToStaticMarkup(<AnalyticsPanel analytics={empty} />);
assert.match(markup, /Estas cifras son parciales/);
assert.match(markup, /No hay eventos disponibles/);
assert.match(markup, /Sin datos/);
assert.match(markup, /no es el tiempo de una visita web/);
assert.match(markup, /Medición no activada/);
assert.match(markup, /Procedencia de registros/);
const populatedMarkup = renderToStaticMarkup(<AnalyticsPanel analytics={analytics} />);
assert.match(populatedMarkup, /30 min/);
assert.match(populatedMarkup, /Calculada con 2 finalizaciones registradas/);
const accountMarkup = renderToStaticMarkup(<AnalyticsPanel analytics={empty} accounts={{ total: 13, registrations: { 7: 2, 30: 5 } }} />);
assert.match(accountMarkup, />13<\/p><p[^>]*>Cuentas registradas actualmente/);
assert.match(accountMarkup, />5<\/p><p[^>]*>Creadas en los últimos 30 días/);
assert.match(accountMarkup, /incluidas las no confirmadas o bloqueadas/);
assert.match(accountMarkup, /no dependen de los eventos de analítica/);
const sessionId = "550e8400-e29b-41d4-a716-446655440000";
const secondSessionId = "550e8400-e29b-41d4-a716-446655440001";
const usageAnalytics = buildAdminAnalytics([
  event("yes", "dashboard_usage_segment", 1, { session_id: sessionId, section: "overview", duration_ms: 30000 }),
  event("yes", "dashboard_usage_segment", 1, { session_id: sessionId, section: "training", duration_ms: 60000 }),
  event("yes", "dashboard_usage_segment", 1, { session_id: secondSessionId, section: "training", duration_ms: 30000 }),
  event("no", "dashboard_usage_segment", 1, { session_id: sessionId, section: "progress", duration_ms: 60000 }),
  event("yes", "dashboard_usage_segment", 1, { session_id: sessionId, section: "progress", duration_ms: 60001 }),
  event("yes", "dashboard_usage_segment", 1, { session_id: "invalid", section: "progress", duration_ms: 100 }),
  event("yes", "dashboard_usage_segment", 8, { session_id: secondSessionId, section: "progress", duration_ms: 10000 }),
  event("yes", "web_usage_segment", 1, { session_id: sessionId, duration_ms: 30000 }),
  event("yes", "web_usage_segment", 1, { session_id: sessionId, duration_ms: 60000 }),
  event("yes", "web_usage_segment", 1, { session_id: secondSessionId, duration_ms: 30000 }),
  event("no", "web_usage_segment", 1, { session_id: sessionId, duration_ms: 60000 }),
  event("yes", "web_usage_segment", 1, { session_id: sessionId, duration_ms: 60001 }),
  event("yes", "web_usage_segment", 8, { session_id: secondSessionId, duration_ms: 10000 }),
], [{ user_id: "yes", accepted: true }, { user_id: "no", accepted: false }], now, true, true);
assert.deepEqual(usageAnalytics.periods[7].dashboardUsage, {
  sessions: 2, averageMs: 60000,
  sectionMs: { overview: 30000, training: 90000, nutrition: 0, progress: 0 },
});
assert.deepEqual(usageAnalytics.periods[7].webUsage, { sessions: 2, averageMs: 60000 });
const usageMarkup = renderToStaticMarkup(<AnalyticsPanel analytics={usageAnalytics} />);
assert.match(usageMarkup, /1 min 5 s/);
assert.match(usageMarkup, /por apertura registrada/);
assert.match(usageMarkup, /de media por sesión registrada/);
assert.match(usageMarkup, /puede incluir inactividad/);
console.log("Analítica: consentimiento, periodos, límites y estado vacío comprobados.");
