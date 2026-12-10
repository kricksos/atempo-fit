/* eslint-disable @typescript-eslint/no-require-imports -- The page uses synthetic server dependencies. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const { renderToStaticMarkup } = require("react-dom/server");

let failing;
let fallbackWorkout = false;
let fallbackVersion = false;
let profile = null;
let planSource = "auto";
let planSnapshot = {};
let nutritionSnapshot = {};
let premiumAccess = false;
const failure = new Error("synthetic database failure");
const originalLoad = Module._load;

function result(key, data, count = null) {
  return key === failing ? { data: null, error: failure, count: null } : { data, error: null, count };
}

function query(table) {
  const filters = [];
  let fields = "";
  let countRequested = false;
  const builder = {
    select(value, options) { fields = value; countRequested = Boolean(options?.head); return this; },
    eq(field, value) { filters.push([field, value]); return this; },
    is() { return this; },
    order() { return this; },
    limit() { return this; },
    in() { return this; },
    gte() { return this; },
    lt() { return this; },
    maybeSingle() { return Promise.resolve(this.value()); },
    then(resolve, reject) { return Promise.resolve(this.value()).then(resolve, reject); },
    value() {
      if (table === "user_consents") return result("consent", null);
      if (table === "profiles") return result("profile", profile);
      if (table === "progress_checkins") return result("checkins", []);
      if (table === "cardio_preferences") return result("cardio", []);
      if (table === "workout_plans") {
        const active = filters.some(([field]) => field === "active");
        return result(active ? "workout-plan" : "workout-plan-fallback", active && fallbackWorkout ? null : { id: "workout", name: "Ejemplo", source: fields.includes("source") ? planSource : undefined });
      }
      if (table === "workout_plan_versions") {
        const active = filters.some(([field]) => field === "active");
        return result(active ? "workout-version" : "workout-version-fallback", active && fallbackVersion ? null : { id: "workout-version", profile_snapshot: planSnapshot });
      }
      if (table === "workout_days") return result("workout-days", [{ id: "day", name: "Ejemplo" }]);
      if (table === "workout_exercises") return result("workout-exercises", []);
      if (table === "workout_sessions") return countRequested ? result("session-count", null, 0) : result("sessions", []);
      if (table === "nutrition_plans") return result("nutrition-plan", { id: "nutrition" });
      if (table === "nutrition_plan_versions") return result("nutrition-version", { id: "nutrition-version", calories: 2000, protein_grams: 100, carbs_grams: 200, fats_grams: 60, meal_count: 1, profile_snapshot: fields.includes("profile_snapshot") ? nutritionSnapshot : undefined });
      if (table === "foods_catalog") return result("foods", []);
      if (table === "nutrition_meals") return result("meals", [{ id: "meal", name: "Ejemplo", suggested_time: null, target_calories: 500 }]);
      if (table === "nutrition_meal_items") return result("items", [{ id: "item", meal_id: "meal", food_id: "food", quantity_grams: 100, role: "protein", alternative_group: null }]);
      if (table === "nutrition_item_selections") return result("selections", []);
      if (table === "nutrition_meal_completions") return result("completions", []);
      throw new Error(`Unexpected query: ${table} (${fields})`);
    },
  };
  return builder;
}

Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "example", user_metadata: {} } } }) } }) };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({ from: query }) };
  if (request === "@/lib/progress-measurements-server") return { loadMeasurements: async () => [] };
  if (request === "@/lib/goal-history-server") return { loadGoalHistory: async () => ({ available: true, entries: [] }) };
  if (request === "@/lib/premium-gifts-server") return { getCurrentPremiumGift: async () => null };
  if (request === "@/lib/premium-access-server") return { profileHasPremium: () => premiumAccess };
  if (request === "@/components/cardio-day-control") return { CardioDayControl: () => null };
  return originalLoad.call(this, request, parent, isMain);
};
const Page = require("../src/app/dashboard/page.tsx").default;
Module._load = originalLoad;

function findDashboardProp(node, name) {
  if (!node || typeof node !== "object") return null;
  if (node.props?.[name]) return node.props[name];
  const children = node.props?.children;
  for (const child of Array.isArray(children) ? children : [children]) {
    const found = findDashboardProp(child, name);
    if (found) return found;
  }
  return null;
}

async function main() {
  assert.ok(await Page());
  for (const key of ["workout-plan", "nutrition-plan", "workout-version", "workout-days", "sessions", "nutrition-version", "foods", "meals", "items", "selections", "completions", "session-count"]) {
    failing = key;
    await assert.rejects(Page(), (error) => error === failure, `${key} should surface its error`);
  }
  failing = "workout-plan-fallback";
  fallbackWorkout = true;
  await assert.rejects(Page(), (error) => error === failure);
  failing = "workout-version-fallback";
  fallbackWorkout = false;
  fallbackVersion = true;
  await assert.rejects(Page(), (error) => error === failure);
  failing = null;
  assert.ok(await Page());
  fallbackVersion = false;
  profile = { restrictions: ["shoulder_injury"], workout_plan_review_needed: false };
  planSnapshot = { restrictions: ["shoulder_injury"], workout_adaptations: [{ kind: "coverage", missingGroups: ["gemelos"] }] };
  const automaticStep = findDashboardProp(await Page(), "trainingStep");
  assert.ok(automaticStep);
  const automaticNotice = renderToStaticMarkup(automaticStep.props.children[0]);
  assert.match(automaticNotice, /Hombro/);
  assert.match(automaticNotice, /rutina automática se generó teniendo en cuenta/);
  const automaticStepMarkup = renderToStaticMarkup(automaticStep);
  assert.ok(automaticStepMarkup.indexOf("Lesiones o molestias registradas") < automaticStepMarkup.indexOf("Tu próximo entrenamiento"));
  const automaticPage = await Page();
  const automaticTraining = renderToStaticMarkup(findDashboardProp(automaticPage, "training"));
  assert.doesNotMatch(automaticTraining, /Tu rutina tiene adaptaciones|Sin ejercicio principal programado|Rutina manual/);
  assert.match(automaticTraining, /Rutina automática/);
  planSource = "manual";
  planSnapshot = { restrictions: ["shoulder_injury"] };
  const manualPage = await Page();
  const manualNotice = renderToStaticMarkup(findDashboardProp(manualPage, "trainingStep").props.children[0]);
  assert.match(manualNotice, /rutina manual, los ejercicios no se comprueban automáticamente con tus lesiones o molestias/);
  assert.match(manualNotice, /podrían causar dolor o agravar tus síntomas/);
  assert.doesNotMatch(manualNotice, /rutina automática se generó/);
  const manualTraining = renderToStaticMarkup(findDashboardProp(manualPage, "training"));
  assert.match(manualTraining, /Rutina manual/);
  assert.doesNotMatch(manualTraining, /Rutina automática/);
  planSource = "copied";
  assert.match(renderToStaticMarkup(findDashboardProp(await Page(), "training")), /Rutina manual/);
  planSnapshot = { restrictions: ["shoulder_injury"], workout_adaptations: [] };
  const regeneratedTraining = renderToStaticMarkup(findDashboardProp(await Page(), "training"));
  assert.match(regeneratedTraining, /Rutina automática/);
  assert.doesNotMatch(regeneratedTraining, /Rutina manual/);
  planSnapshot = null;
  const unknownOriginPage = await Page();
  assert.doesNotMatch(renderToStaticMarkup(findDashboardProp(unknownOriginPage, "training")), /Rutina manual|Rutina automática/);
  assert.match(renderToStaticMarkup(findDashboardProp(unknownOriginPage, "trainingStep").props.children[0]), /No podemos confirmar/);
  planSnapshot = { restrictions: ["shoulder_injury"] };
  fallbackWorkout = true;
  assert.doesNotMatch(renderToStaticMarkup(findDashboardProp(await Page(), "training")), /Rutina manual|Rutina automática/);
  fallbackWorkout = false;
  fallbackVersion = true;
  assert.doesNotMatch(renderToStaticMarkup(findDashboardProp(await Page(), "training")), /Rutina manual|Rutina automática/);
  fallbackVersion = false;
  planSource = "auto";
  planSnapshot = { restrictions: ["knee_injury"] };
  const staleNotice = renderToStaticMarkup(findDashboardProp(await Page(), "trainingStep").props.children[0]);
  assert.match(staleNotice, /No podemos confirmar/);
  assert.doesNotMatch(staleNotice, /rutina automática se generó/);
  premiumAccess = true;
  profile = { food_restrictions: ["nuts"], nutrition_plan_review_needed: false };
  nutritionSnapshot = { food_restrictions: ["nuts"] };
  const foodNotice = renderToStaticMarkup(findDashboardProp(await Page(), "nutritionNotice"));
  assert.match(foodNotice, /Frutos secos/);
  assert.doesNotMatch(foodNotice, /Revisar mi dieta/);
  nutritionSnapshot = { food_restrictions: ["gluten"] };
  const staleFoodNotice = renderToStaticMarkup(findDashboardProp(await Page(), "nutritionNotice"));
  assert.match(staleFoodNotice, /podría no reflejar estas restricciones/);
  assert.match(staleFoodNotice, /Revisar mi dieta/);
  console.log("Dashboard: errores de carga y alternativas verificados con datos ficticios.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
