/* eslint-disable @typescript-eslint/no-require-imports -- Authentication and data are simulated. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const userId = "550e8400-e29b-41d4-a716-446655440000";
const otherUser = "550e8400-e29b-41d4-a716-446655440001";
let enabled = true;
let user = { id: userId };
let accepted = true;
let consentError = null;
let insertError = null;
const inserted = [];
const db = {
  from(table) {
    if (table === "user_consents") {
      return {
        select() { return this; }, eq() { return this; }, order() { return this; }, limit() { return this; },
        async maybeSingle() { return { data: accepted === null ? null : { accepted }, error: consentError }; },
      };
    }
    assert.equal(table, "analytics_events");
    return { async insert(row) { if (!insertError) inserted.push(row); return { error: insertError }; } };
  },
};
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/dashboard-usage-server") return { webSessionUsageEnabled: () => enabled };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => db };
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) };
  return originalLoad.call(this, request, parent, isMain);
};
const { GET, POST } = require("../src/app/api/analytics/web-session/route.ts");
Module._load = originalLoad;
const body = { userId, sessionId: "550e8400-e29b-41d4-a716-446655440002", durationMs: 5000 };
const request = (value) => new Request("http://localhost/api/analytics/web-session", { method: "POST", body: JSON.stringify(value) });

async function main() {
  enabled = false;
  assert.equal((await GET()).status, 404);
  enabled = true; user = null;
  assert.equal((await GET()).status, 401);
  user = { id: userId }; accepted = false;
  assert.equal((await GET()).status, 403);
  assert.equal((await POST(request(body))).status, 403);
  assert.equal(inserted.length, 0);
  accepted = true;
  const response = await GET();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { userId });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal((await POST(request({ ...body, durationMs: 60001 }))).status, 400);
  assert.equal((await POST(request({ ...body, userId: otherUser }))).status, 409);
  assert.equal((await POST(request(body))).status, 204);
  assert.deepEqual(inserted[0], { user_id: userId, event_name: "web_usage_segment", metadata: { session_id: body.sessionId, duration_ms: 5000 } });
  accepted = false;
  assert.equal((await POST(request(body))).status, 403);
  assert.equal(inserted.length, 1);
  consentError = { message: "simulated consent failure" };
  assert.equal((await GET()).status, 500);
  consentError = null; accepted = true; insertError = { message: "simulated insert failure" };
  assert.equal((await POST(request(body))).status, 500);
  console.log("Sesiones web: autenticación, consentimiento y errores comprobados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
