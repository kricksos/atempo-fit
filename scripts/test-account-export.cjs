/* eslint-disable @typescript-eslint/no-require-imports -- The database is simulated for this route test. */
const assert = require("node:assert/strict");
const Module = require("node:module");
let user = { id: "fixture" };
let failure = null;
const orders = [];
class Query {
  constructor(table) { this.table = table; }
  select() { return this; }
  eq() { return this; }
  order(column) { orders.push([this.table, column]); return this; }
  result() { return { data: this.table === "progress_checkins" ? [{ id: "checkin" }] : [], error: this.table === failure ? new Error("database failure") : null }; }
  maybeSingle() { return Promise.resolve(this.result()); }
  then(resolve, reject) { return Promise.resolve(this.result()).then(resolve, reject); }
}
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({ from: (table) => new Query(table) }) };
  if (request === "@/lib/goal-history-server") return { loadGoalHistory: async () => ({ available: true, entries: [{ id: "goal" }] }) };
  return originalLoad.call(this, request, parent, isMain);
};
const { GET } = require("../src/app/api/account/export/route.ts");
Module._load = originalLoad;

async function main() {
  user = null;
  assert.equal((await GET()).status, 401);
  user = { id: "fixture" };
  const response = await GET();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const data = await response.json();
  assert.deepEqual(data.progress_checkins, [{ id: "checkin" }]);
  assert.deepEqual(data.goal_history, [{ id: "goal" }]);
  assert.ok(orders.some(([table, column]) => table === "cardio_preferences" && column === "updated_at"));
  failure = "progress_checkins";
  assert.equal((await GET()).status, 500);
  console.log("Exportación: bienestar, objetivos, orden de cardio y errores comprobados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
