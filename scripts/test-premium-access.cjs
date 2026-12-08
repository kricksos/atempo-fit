/* eslint-disable @typescript-eslint/no-require-imports -- The database is simulated for these server tests. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const originalLoad = Module._load;

let profile = null;
let failure = null;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({ from: () => ({
    select() { return this; },
    eq() { return this; },
    maybeSingle: async () => ({ data: profile, error: failure }),
  }) }) };
  return originalLoad.call(this, request, parent, isMain);
};
const { profileHasPremium, getPremiumAccess, requirePremiumApi } = require("../src/lib/premium-access-server.ts");
Module._load = originalLoad;

async function main() {
  const now = Date.parse("2026-01-01T00:00:00Z");
  const active = { subscription_plan: "monthly", subscription_status: "active", subscription_renews_at: null };
  assert.equal(profileHasPremium(null, now), false);
  assert.equal(profileHasPremium({ ...active, subscription_plan: "free" }, now), false);
  assert.equal(profileHasPremium(active, now), true);
  assert.equal(profileHasPremium({ ...active, subscription_status: "paused" }, now), false);
  assert.equal(profileHasPremium({ ...active, subscription_status: "cancelled", subscription_renews_at: "2026-02-01T00:00:00Z" }, now), true);
  assert.equal(profileHasPremium({ ...active, subscription_status: "cancelled", subscription_renews_at: "2026-01-01T00:00:00Z" }, now), false);
  assert.throws(() => profileHasPremium({ ...active, subscription_status: "unknown" }, now));
  assert.equal(await getPremiumAccess("user"), false);
  assert.equal((await requirePremiumApi("user")).status, 403);
  profile = active;
  assert.equal(await requirePremiumApi("user"), null);
  failure = new Error("database unavailable");
  assert.equal((await requirePremiumApi("user")).status, 503);
  console.log("Premium: estados, cancelación y errores de consulta comprobados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
