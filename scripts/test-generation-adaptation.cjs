/* eslint-disable @typescript-eslint/no-require-imports -- Server dependencies are replaced through the CommonJS loader. */
const assert = require("node:assert/strict");
const Module = require("node:module");

const profile = {
  user_id: "test-user", sex: "male", age: 30, height_cm: 178, current_weight_kg: 80,
  primary_goal: "Ganar masa muscular", experience: "Nunca he entrenado",
  days_per_week: 2, session_duration_minutes: 60, meal_count: 4,
  training_place: "Casa", training_equipment: ["dumbbell"], restrictions: [], food_restrictions: [],
};
const { originalCatalog, hipExercise } = require("./workout-planner-fixtures.cjs");
const { generateInitialPlan, parsePlanningProfile } = require("../src/features/planning/engine.ts");
let catalog = originalCatalog;
let mode = "";
let sequence = 0;
let publication = "published";
const writes = [];
class Query {
  constructor(table) { this.table = table; this.operation = "read"; this.fields = ""; }
  select(fields) { this.fields = fields; return this; }
  eq() { return this; }
  order() { this.ordered = true; return this; }
  limit() { return this; }
  in(column, values) { this.inValues = values; return this; }
  insert(values) { this.operation = "insert"; writes.push({ table: this.table, operation: this.operation, values }); return this; }
  update(values) { this.operation = "update"; writes.push({ table: this.table, operation: this.operation, values }); return this; }
  delete() { this.operation = "delete"; writes.push({ table: this.table, operation: this.operation }); return this; }
  result() {
    if (this.operation === "insert") return { data: { id: `${this.table}-${++sequence}` }, error: null };
    if (this.operation !== "read") return { data: null, error: null };
    if (this.table === "profiles") return { data: profile, error: null };
    if (this.table === "workout_plans") return { data: mode === "initial" ? null : { id: "active-plan", updated_at: "2026-01-01" }, error: null };
    if (this.table === "workout_plan_versions") return { data: this.ordered ? { version_number: 1 } : { id: "old-version", version_number: 1 }, error: null };
    if (this.table === "exercises" || this.table === "foods_catalog") return { data: this.inValues.map((name) => ({ id: name, name })), error: null };
    return { data: null, error: null };
  }
  single() { return Promise.resolve(this.result()); }
  maybeSingle() { return Promise.resolve(this.result()); }
  then(resolve, reject) { return Promise.resolve(this.result()).then(resolve, reject); }
}
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "test-user", email: "test@example.invalid" } } }) } }) };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({
    from: (table) => new Query(table),
    rpc: async (name, values) => { writes.push({ table: name, operation: "rpc", values }); return { data: publication, error: null }; },
  }) };
  if (request === "@/lib/exercise-catalog") return { getPlanningExerciseCatalog: async () => catalog.map((exercise) => ({ ...exercise, id: exercise.name })) };
  if (request === "@/lib/admin-access") return { isAdminUser: () => true };
  return originalLoad.call(this, request, parent, isMain);
};
const routes = {
  initial: require("../src/app/api/plans/generate/route.ts").POST,
  automatic: require("../src/app/api/workouts/automatic/route.ts").POST,
  review: require("../src/app/api/plans/workout/regenerate/route.ts").POST,
  admin: require("../src/app/api/admin/users/[userId]/regenerate/route.ts").POST,
};
Module._load = originalLoad;

async function submit(body) {
  const request = new Request("http://localhost/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const response = await routes[mode](request, { params: Promise.resolve({ userId: "test-user" }) });
  return { status: response.status, data: await response.json() };
}
function savedWorkout() {
  if (mode === "review") {
    const workout = writes.find((item) => item.table === "publish_checkin").values.p_workout;
    return {
      adaptations: workout.adaptations,
      days: workout.days.map((day) => day.exercises.map((item) => ({
        name: item.exercise_id, sets: item.sets, repetitions: item.repetitions, restSeconds: item.restSeconds,
      }))),
    };
  }
  const version = writes.find((item) => item.table === "workout_plan_versions" && item.operation === "insert");
  return {
    adaptations: version.values.profile_snapshot.workout_adaptations,
    days: writes.filter((item) => item.table === "workout_exercises" && item.operation === "insert").map((day) => day.values.map((item) => ({
      name: item.exercise_id, sets: item.sets, repetitions: item.repetitions, restSeconds: item.rest_seconds,
    }))),
  };
}
async function main() {
  for (mode of Object.keys(routes)) {
    writes.length = 0;
    catalog = originalCatalog;
    const body = mode === "admin" ? { type: "workout" } : {};
    const first = await submit(body);
    assert.equal(first.status, 409, mode);
    assert.equal(first.data.action, "adaptation_required", mode);
    assert.match(first.data.error, /confirmación/, mode);
    assert.ok(first.data.adaptations.some((item) => item.unfilled?.includes("Peso muerto rumano con pesa rusa")), mode);
    assert.ok(first.data.adaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("isquiotibiales")), mode);
    assert.equal(writes.length, 0, `${mode}: la propuesta no debe guardar ni activar nada`);
    const invalid = await submit({ ...body, adaptationToken: "invalid" });
    assert.equal(invalid.status, 400, mode);
    assert.equal(writes.length, 0, `${mode}: un token inválido no debe activar nada`);

    catalog = [];
    const emptyCatalog = await submit(body);
    assert.equal(emptyCatalog.status, 400, `${mode}: no debe generar una rutina sin catálogo`);
    assert.match(emptyCatalog.data.error, /catálogo/);
    assert.equal(writes.length, 0, `${mode}: un catálogo vacío no debe activar nada`);

    catalog = originalCatalog.filter((exercise) => exercise.primaryMuscle !== "lats");
    const changed = await submit({ ...body, adaptationToken: first.data.adaptationToken });
    assert.equal(changed.status, 409, mode);
    assert.equal(changed.data.action, "adaptation_required", mode);
    assert.notEqual(changed.data.adaptationToken, first.data.adaptationToken, mode);
    assert.equal(writes.length, 0, `${mode}: la propuesta modificada requiere confirmación`);

    catalog = [{ ...originalCatalog[0], equipment: ["machine"] }];
    const blocked = await submit({ ...body, adaptationToken: first.data.adaptationToken });
    assert.equal(blocked.status, 400, mode);
    assert.equal(writes.length, 0, `${mode}: no debe activarse un día vacío`);

    catalog = originalCatalog;
    const accepted = await submit({ ...body, adaptationToken: first.data.adaptationToken });
    assert.equal(accepted.status, 200, mode);
    assert.deepEqual(accepted.data.adaptations, first.data.adaptations, mode);
    assert.deepEqual(savedWorkout().adaptations, first.data.adaptations, mode);
    assert.equal(savedWorkout().days.length, 2, mode);
    assert.ok(savedWorkout().days.flat().length > 0, mode);
    if (mode === "review") assert.ok(writes.every((item) => item.table === "publish_checkin"), "La revisión usa una sola transacción");

    writes.length = 0;
    catalog = [...originalCatalog, hipExercise];
    const fullPreview = await submit(body);
    assert.equal(fullPreview.status, 409, mode);
    assert.ok(fullPreview.data.adaptations.every((item) => item.kind === "review"), mode);
    const full = await submit({ ...body, adaptationToken: fullPreview.data.adaptationToken });
    assert.equal(full.status, 200, mode);
    assert.ok(savedWorkout().days.flat().length > 0, mode);

    writes.length = 0;
    profile.session_duration_minutes = 30;
    catalog = [...originalCatalog, hipExercise].filter((exercise) => exercise.primaryMuscle !== "lats");
    const short = await submit(body);
    assert.equal(short.status, 409, mode);
    assert.ok(short.data.adaptations.some((item) => item.kind === "coverage" && item.missingGroups.includes("espalda")), mode);
    assert.equal(writes.length, 0, `${mode}: la cobertura incompleta requiere confirmación`);
    const confirmedShort = await submit({ ...body, adaptationToken: short.data.adaptationToken });
    assert.equal(confirmedShort.status, 200, mode);
    assert.deepEqual(confirmedShort.data.adaptations, short.data.adaptations, mode);
    assert.deepEqual(savedWorkout().adaptations, short.data.adaptations, mode);
    profile.session_duration_minutes = 60;

    writes.length = 0;
    profile.restrictions = ["shoulder_injury"];
    catalog = [...originalCatalog, hipExercise];
    const injuryPreview = await submit(body);
    assert.equal(injuryPreview.status, 409, `${mode}: la propuesta requiere confirmación también con lesiones`);
    assert.ok(injuryPreview.data.adaptations.some((item) => item.kind === "review" &&
      item.reasons.some((reason) => reason.includes("por debajo del tiempo"))), mode);
    assert.ok(injuryPreview.data.adaptations.some((item) => item.kind === "review" &&
      item.reasons.some((reason) => reason.includes("series"))), mode);
    assert.equal(writes.length, 0, `${mode}: no debe publicar antes de confirmar la carga`);
    const injury = await submit({ ...body, adaptationToken: injuryPreview.data.adaptationToken });
    assert.equal(injury.status, 200, mode);
    assert.ok(injury.data.adaptations.some((item) => item.kind === "review"), mode);
    assert.deepEqual(savedWorkout().adaptations, injury.data.adaptations, mode);
    assert.ok(savedWorkout().days.flat().length > 0, mode);
    const expectedDays = generateInitialPlan(parsePlanningProfile(profile), catalog, { allowAdaptation: true }).days;
    assert.deepEqual(savedWorkout().days, expectedDays.map((day) => day.exercises), `${mode}: debe conservar el orden generado`);
    if (mode !== "review") for (const write of writes.filter((item) => item.table === "workout_exercises" && item.operation === "insert")) {
      assert.deepEqual(write.values.map((item) => item.order_number), write.values.map((_, index) => index + 1), mode);
    }
    writes.length = 0;
    profile.session_duration_minutes = 30;
    catalog = [originalCatalog[0], originalCatalog[6]];
    const lightInjury = await submit(body);
    assert.equal(lightInjury.status, 409, `${mode}: una cobertura incompleta y sesiones repetidas requieren revisión`);
    assert.ok(lightInjury.data.adaptations.some((item) => item.kind === "coverage"), mode);
    assert.ok(lightInjury.data.adaptations.some((item) => item.kind === "review" &&
      item.reasons.some((reason) => reason.includes("sesiones consecutivas comparten"))), mode);
    assert.equal(writes.length, 0, `${mode}: no debe publicar una propuesta incompleta sin revisión`);
    assert.equal((await submit({ ...body, adaptationToken: lightInjury.data.adaptationToken })).status, 200, mode);
    profile.session_duration_minutes = 60;
    profile.restrictions = [];

    writes.length = 0;
    profile.days_per_week = 5;
    profile.workout_distribution_five = "muscle_groups";
    catalog = [originalCatalog[0], originalCatalog[6]];
    const limited = await submit(body);
    assert.equal(limited.status, 409, `${mode}: el catálogo insuficiente requiere revisión`);
    assert.equal(limited.data.days.length, 5, mode);
    assert.ok(limited.data.adaptations.some((item) => item.kind === "coverage"), mode);
    assert.equal(writes.length, 0, `${mode}: la propuesta no debe publicarse sin revisión`);
    assert.equal((await submit({ ...body, adaptationToken: limited.data.adaptationToken })).status, 200, mode);
    assert.equal(savedWorkout().days.length, 5, mode);
    profile.days_per_week = 2;
    delete profile.workout_distribution_five;
  }
  mode = "review";
  writes.length = 0;
  catalog = [...originalCatalog, hipExercise];
  publication = "changed";
  const stale = await submit({ adaptationToken: (await submit({})).data.adaptationToken });
  assert.equal(stale.status, 409);
  assert.ok(writes.every((item) => item.table === "publish_checkin"));
  console.log("Generaciones simuladas: inicial, automática, revisión y administración correctas.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
