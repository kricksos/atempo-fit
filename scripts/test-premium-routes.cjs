/* eslint-disable @typescript-eslint/no-require-imports -- Routes run with synthetic authentication and database access. */
const assert = require("node:assert/strict");
const Module = require("node:module");
let user = { id: "fixture" };
let queryError = null;
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({ from: (table) => {
    assert.equal(table, "profiles", "A Free request must not access the protected data");
    return {
      select() { return this; },
      eq() { return this; },
      maybeSingle: async () => ({ data: { subscription_plan: "free", subscription_status: "active", subscription_renews_at: null }, error: queryError }),
    };
  } }) };
  return originalLoad.call(this, request, parent, isMain);
};
const routes = [
  ["GET", "../src/app/api/progress/training/route.ts"],
  ["POST", "../src/app/api/progress/weight/route.ts"],
  ["POST", "../src/app/api/progress/target/route.ts"],
  ["POST", "../src/app/api/progress/checkin/route.ts"],
  ["POST", "../src/app/api/plans/adjust/route.ts"],
  ["POST", "../src/app/api/plans/nutrition/activate/route.ts"],
  ["POST", "../src/app/api/plans/nutrition/completion/route.ts"],
  ["POST", "../src/app/api/plans/nutrition/manual/route.ts"],
  ["POST", "../src/app/api/plans/nutrition/regenerate/route.ts"],
  ["POST", "../src/app/api/plans/nutrition/substitution/route.ts"],
  ["PATCH", "../src/app/api/profile/meals-out/route.ts"],
].map(([method, path]) => ({ method, path, handler: require(path)[method] }));
Module._load = originalLoad;

async function main() {
  for (const { method, path, handler } of routes) {
    const request = () => new Request("http://localhost/api/test", { method });
    user = null;
    assert.equal((await handler(request())).status, 401, path);
    user = { id: "fixture" };
    queryError = null;
    assert.equal((await handler(request())).status, 403, path);
    queryError = new Error("database unavailable");
    assert.equal((await handler(request())).status, 503, path);
  }
  console.log("Rutas Premium: autenticación, bloqueo Free y errores de suscripción comprobados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
