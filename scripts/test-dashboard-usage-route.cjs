/* eslint-disable @typescript-eslint/no-require-imports -- Authentication and data are simulated. */
const assert = require("node:assert/strict");
const Module = require("node:module");
let enabled = true;
let user = { id: "user-1" };
let accepted = true;
let consentError = null;
let insertError = null;
const inserted = [];
const db = {
  from(table) {
    if (table === "user_consents") {
      const builder = {
        select() { return this; }, eq() { return this; }, order() { return this; }, limit() { return this; },
        async maybeSingle() { return { data: accepted === null ? null : { accepted }, error: consentError }; },
      };
      return builder;
    }
    assert.equal(table, "analytics_events");
    return { async insert(row) { if (!insertError) inserted.push(row); return { error: insertError }; } };
  },
};
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/dashboard-usage-server") return { dashboardUsageEnabled: () => enabled };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => db };
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) };
  return originalLoad.call(this, request, parent, isMain);
};
const { POST } = require("../src/app/api/analytics/dashboard-usage/route.ts");
Module._load = originalLoad;
const body = { type: "segment", sessionId: "550e8400-e29b-41d4-a716-446655440000", section: "overview", durationMs: 5000 };
const request = (value) => new Request("http://localhost/api/analytics/dashboard-usage", { method: "POST", body: JSON.stringify(value) });

async function main() {
  enabled = false;
  assert.equal((await POST(request(body))).status, 404);
  assert.equal((await POST(request({ type: "view" }))).status, 204);
  assert.deepEqual(inserted[0], { user_id: "user-1", event_name: "dashboard_viewed", metadata: {} });
  enabled = true; user = null;
  assert.equal((await POST(request(body))).status, 401);
  user = { id: "user-1" };
  assert.equal((await POST(request({ ...body, section: "other" }))).status, 400);
  accepted = false;
  assert.equal((await POST(request(body))).status, 403);
  assert.equal(inserted.length, 1);
  accepted = true;
  assert.equal((await POST(request(body))).status, 204);
  assert.deepEqual(inserted[1], { user_id: "user-1", event_name: "dashboard_usage_segment", metadata: { session_id: body.sessionId, section: "overview", duration_ms: 5000 } });
  accepted = false;
  assert.equal((await POST(request(body))).status, 403);
  assert.equal(inserted.length, 2);
  consentError = { message: "simulated consent failure" };
  assert.equal((await POST(request(body))).status, 500);
  consentError = null; accepted = true; insertError = { message: "simulated insert failure" };
  assert.equal((await POST(request(body))).status, 500);
  console.log("Uso del dashboard: autenticación, consentimiento y errores comprobados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
