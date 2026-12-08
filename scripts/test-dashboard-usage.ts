import assert from "node:assert/strict";

import { dashboardUsageSchema, trackDashboardSection, type DashboardUsageSegment } from "../src/features/analytics/dashboard-usage";

const sessionId = "550e8400-e29b-41d4-a716-446655440000";
let time = 0;
let visible = true;
let interval: (() => void) | undefined;
const listeners = new Map<string, () => void>();
const sent: DashboardUsageSegment[] = [];
const stop = trackDashboardSection(sessionId, "training", (segment) => sent.push(segment), {
  now: () => time,
  visible: () => visible,
  subscribe: (type, listener) => {
    listeners.set(type, listener);
    return () => { listeners.delete(type); };
  },
  every: (callback) => {
    interval = callback;
    return () => { interval = undefined; };
  },
});
time = 30000;
interval?.();
time = 45000;
visible = false;
listeners.get("visibilitychange")?.();
time = 100000;
interval?.();
visible = true;
listeners.get("visibilitychange")?.();
time = 110000;
listeners.get("pagehide")?.();
time = 200000;
listeners.get("pageshow")?.();
time = 280000;
stop();
assert.deepEqual(sent.map((segment) => segment.durationMs), [30000, 15000, 10000, 60000]);
assert.equal(listeners.size, 0);
assert.equal(interval, undefined);
assert.equal(dashboardUsageSchema.safeParse({ sessionId, section: "training", durationMs: 60000 }).success, true);
assert.equal(dashboardUsageSchema.safeParse({ sessionId, section: "training", durationMs: 60001 }).success, false);
assert.equal(dashboardUsageSchema.safeParse({ sessionId, section: "training", durationMs: 100, url: "/private" }).success, false);
console.log("Uso del dashboard: visibilidad, cierres, límite y validación comprobados.");
