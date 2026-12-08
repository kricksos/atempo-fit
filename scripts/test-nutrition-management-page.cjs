/* eslint-disable @typescript-eslint/no-require-imports -- The page uses synthetic server dependencies. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

let fixture;
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "fixture-user" } } }) } }) };
  if (request === "@/lib/premium-access-server") return { getPremiumAccess: async () => true };
  if (request === "next/navigation") return { redirect: (url) => { throw new Error(`redirect:${url}`); } };
  if (request === "@/components/nutrition-management") return { NutritionManagement: () => React.createElement("div") };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({
    from(table) {
      const filters = [];
      return {
        select(_fields, options) { if (table === "nutrition_plan_versions" && options) assert.equal(options.count, "exact"); return this; },
        eq(field, value) { filters.push([field, value]); return this; },
        order(field, options) { assert.equal(field, "version_number"); assert.equal(options.ascending, false); return this; },
        async limit(limit) {
          assert.equal(limit, 12);
          assert.deepEqual(filters, [["nutrition_plan_id", "fixture-plan"]]);
          return fixture.history;
        },
        async maybeSingle() {
          if (table === "nutrition_plans") {
            assert.deepEqual(filters, [["user_id", "fixture-user"], ["active", true]]);
            return fixture.plan;
          }
          assert.equal(table, "nutrition_plan_versions");
          assert.deepEqual(filters, [["nutrition_plan_id", "fixture-plan"], ["active", true]]);
          return fixture.active;
        },
      };
    },
  }) };
  return originalLoad.call(this, request, parent, isMain);
};
const Page = require("../src/app/nutrition/builder/page.tsx").default;
Module._load = originalLoad;

const version = (number, active = false) => ({
  id: `version-${number}`, version_number: number, calories: 2000, protein_grams: 100,
  carbs_grams: 200, fats_grams: 60, meal_count: 3, profile_snapshot: { manual_name: `Dieta ${number}` },
  reason: "onboarding", active, created_at: "2026-01-01",
});
const plan = { data: { id: "fixture-plan", name: "Mi dieta" }, error: null };
const recent = Array.from({ length: 12 }, (_, index) => version(20 - index));
const run = (section = "home") => Page({ searchParams: Promise.resolve({ section }) });

async function main() {
  fixture = { plan, history: { data: recent, count: 20, error: null }, active: { data: version(1, true), error: null } };
  const oldActive = await run("active");
  assert.equal(oldActive.props.activeVersion.versionNumber, 1);
  assert.equal(oldActive.props.planName, "Dieta 1");
  assert.equal(oldActive.props.versions.length, 13);
  assert.equal(oldActive.props.historyTruncated, true);
  assert.equal(oldActive.props.initialSection, "active");

  fixture = { plan, history: { data: recent, count: 13, error: null }, active: { data: version(1, true), error: null } };
  assert.equal((await run()).props.historyTruncated, false);

  fixture = { plan, history: { data: [version(3, true), version(2)], count: 2, error: null } };
  const recentActive = await run();
  assert.equal(recentActive.props.activeVersion.versionNumber, 3);
  assert.equal(recentActive.props.versions.length, 2);
  assert.equal(recentActive.props.historyTruncated, false);

  fixture = { plan: { data: null, error: null } };
  const noPlan = await run();
  assert.equal(noPlan.props.activeVersion, null);
  assert.deepEqual(noPlan.props.versions, []);

  fixture = { plan, history: { data: [], count: 0, error: null }, active: { data: null, error: null } };
  assert.equal((await run()).props.activeVersion, null);

  const originalError = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args);
  try {
    for (const failedFixture of [
      { plan: { data: null, error: { message: "plan failed" } } },
      { plan, history: { data: null, count: null, error: { message: "history failed" } } },
      { plan, history: { data: recent, count: 20, error: null }, active: { data: null, error: { message: "active failed" } } },
      { plan, history: { data: [], count: null, error: null } },
    ]) {
      fixture = failedFixture;
      const markup = renderToStaticMarkup(await run("active"));
      assert.match(markup, /No hemos podido cargar tus dietas/);
      assert.match(markup, /href="\/nutrition\/builder\?section=active"/);
      assert.doesNotMatch(markup, /Todavía no tienes una dieta activa/);
    }
    assert.equal(errors.length, 4);
  } finally {
    console.error = originalError;
  }
  console.log("Gestor de dietas: versión activa e incidencias de carga verificadas con datos ficticios.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
