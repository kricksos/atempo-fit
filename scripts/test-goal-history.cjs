/* eslint-disable @typescript-eslint/no-require-imports -- Exercises the server query with an isolated database. */
const assert = require("node:assert/strict");
const { loadGoalHistory } = require("../src/lib/goal-history-server.ts");

const rows = Array.from({ length: 501 }, (_, index) => ({ id: String(index), sequence: index, user_id: "one", primary_goal: "Mantener peso", target_weight_kg: null, recorded_at: "2026-01-01T00:00:00Z", is_baseline: false }));
rows.push({ ...rows[0], user_id: "two" });
let error = null;
let ranges = [];
class Query {
  select() { return this; }
  eq(key, value) { assert.equal(key, "user_id"); this.userId = value; return this; }
  order(column, options) { assert.equal(column, "sequence"); assert.equal(options.ascending, false); return this; }
  range(start, end) {
    ranges.push(start);
    return Promise.resolve(error ? { data: null, error } : { data: rows.filter((row) => row.user_id === this.userId).slice(start, end + 1), error: null });
  }
}
const db = { from(table) { assert.equal(table, "profile_goal_history"); return new Query(); } };
async function main() {
  const result = await loadGoalHistory(db, "one");
  assert.equal(result.available, true);
  assert.equal(result.entries.length, 501);
  assert.ok(result.entries.every((entry) => entry.user_id === "one"));
  assert.deepEqual(ranges, [0, 500]);
  error = { code: "PGRST205" };
  const originalError = console.error;
  try {
    let logged = false;
    console.error = () => { logged = true; };
    assert.deepEqual(await loadGoalHistory(db, "one"), { available: false });
    assert.equal(logged, true);
  } finally { console.error = originalError; }
  error = { code: "OTHER", message: "database error" };
  await assert.rejects(loadGoalHistory(db, "one"), (reason) => reason === error);
  console.log("Historial: paginación, aislamiento y errores explícitos.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
