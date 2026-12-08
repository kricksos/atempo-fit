/* eslint-disable @typescript-eslint/no-require-imports -- Pages run with synthetic server dependencies. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const { renderToStaticMarkup } = require("react-dom/server");

let signedIn = false;
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: signedIn ? { id: "fixture", user_metadata: {} } : null } }) } }) };
  if (request === "@/lib/premium-access-server") return { getPremiumAccess: async () => true };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({
    from(table) {
      const builder = {
        select() { return this; },
        eq() { return this; },
        order() { return this; },
        limit() { return this; },
        async single() {
          if (table === "workout_days") return { data: { id: "day", name: "Día", order_number: 1, workout_plan_version_id: "version" }, error: null };
          if (table === "workout_plan_versions") return { data: { workout_plan_id: "plan" }, error: null };
          if (table === "workout_plans") return { data: { user_id: "fixture" }, error: null };
          throw new Error(`Unexpected single query: ${table}`);
        },
        async maybeSingle() { return { data: null, error: null }; },
        then(resolve, reject) {
          const data = table === "workout_days" ? [{ id: "day" }] : [];
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return builder;
    },
  }) };
  return originalLoad.call(this, request, parent, isMain);
};
const Dashboard = require("../src/app/dashboard/page.tsx").default;
const Account = require("../src/app/account/page.tsx").default;
const Achievements = require("../src/app/achievements/page.tsx").default;
const Checkin = require("../src/app/checkin/page.tsx").default;
const Workout = require("../src/app/workout/[dayId]/page.tsx").default;
Module._load = originalLoad;

async function main() {
  for (const page of [
    () => Dashboard(),
    () => Account({ searchParams: Promise.resolve({}) }),
    () => Achievements(),
    () => Checkin({ searchParams: Promise.resolve({}) }),
  ]) {
    const markup = renderToStaticMarkup(await page());
    assert.match(markup, /Necesitas iniciar sesión/);
    assert.match(markup, /href="\/login"/);
    assert.match(markup, /Ir al acceso/);
  }
  signedIn = true;
  const profile = renderToStaticMarkup(await Checkin({ searchParams: Promise.resolve({}) }));
  assert.match(profile, /Completa primero tu perfil inicial/);
  assert.match(profile, /href="\/dashboard"/);
  assert.match(profile, /Volver al panel/);
  const workout = renderToStaticMarkup(await Workout({ params: Promise.resolve({ dayId: "day" }) }));
  assert.match(workout, /Este entrenamiento no tiene ejercicios/);
  assert.match(workout, /href="\/dashboard"/);
  assert.match(workout, /Volver al dashboard/);
  console.log("Estados secundarios: autenticación, perfil ausente y rutina vacía verificados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
