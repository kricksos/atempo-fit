/* eslint-disable @typescript-eslint/no-require-imports -- Server dependencies are replaced for isolated route tests. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const { z } = require("zod");
const { continuityOptions, techniqueOptions } = require("../src/lib/training-experience.ts");

const initialProfile = {
  user_id: "fixture", primary_goal: "Ganar masa muscular", days_per_week: 3, session_duration_minutes: 60,
  training_place: "Casa", training_equipment: ["dumbbell"], restrictions: [], food_restrictions: [], priorities: [],
  workout_plan_review_needed: false, nutrition_plan_review_needed: false,
};
let profile;
let absent;
let writes;
let premium = true;
class Query {
  constructor(table) { this.table = table; this.operation = "read"; }
  select() { return this; }
  eq() { return this; }
  order() { return this; }
  limit() { return this; }
  in(column, values) { this.values = values; return this; }
  update(values) { this.operation = "update"; writes.push({ table: this.table, operation: "update", values }); return this; }
  insert(values) { this.operation = "insert"; writes.push({ table: this.table, operation: "insert", values }); return this; }
  result() {
    if (this.operation === "insert") return { data: { id: `new-${this.table}` }, error: null };
    if (this.operation !== "read") return { data: null, error: null };
    if (this.table === "profiles") return { data: profile, error: null };
    if (this.table === absent) return { data: null, error: null };
    if (this.table === "workout_plans" || this.table === "nutrition_plans") return { data: { id: this.table }, error: null };
    if (this.table === "workout_plan_versions" || this.table === "nutrition_plan_versions") return { data: { id: this.table, version_number: 1, meal_count: 4 }, error: null };
    if (this.table === "exercises" || this.table === "foods_catalog") return { data: this.values.map((name) => ({ id: name, name })), error: null };
    return { data: null, error: null };
  }
  single() { return Promise.resolve(this.result()); }
  maybeSingle() { return Promise.resolve(this.result()); }
  then(resolve, reject) { return Promise.resolve(this.result()).then(resolve, reject); }
}
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "fixture" } } }) } }) };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({
    from: (table) => new Query(table),
    rpc: async (name, values) => { writes.push({ table: name, operation: "rpc", values }); return { data: values.p_workout || values.p_nutrition ? "published" : "profile_updated", error: null }; },
  }) };
  if (request === "@/lib/exercise-catalog") return { getPlanningExerciseCatalog: async () => [{ id: "exercise-id", name: "Ejercicio" }] };
  if (request === "@/lib/premium-access-server") return { requirePremiumApi: async () => premium ? null : Response.json({ error: "Premium" }, { status: 403 }) };
  if (request === "@/features/planning/adaptation-gate") return { adaptationGate: () => null, adaptationTokenSchema: z.string().optional() };
  if (request === "@/features/planning/engine") return {
    PlanningAvailabilityError: class PlanningAvailabilityError extends Error {},
    parsePlanningProfile: (value) => value,
    generateInitialPlan: () => ({
      structure: "fixture", workoutAdaptations: [], calories: 2000, proteinGrams: 100, carbsGrams: 200, fatsGrams: 50, mealCount: 1,
      days: [{ name: "Día", exercises: [{ name: "Ejercicio", sets: 2, repetitions: "8-12", restSeconds: 60 }] }],
      meals: [{ name: "Comida", targetCalories: 2000, suggestedTime: "12:00", items: [{ name: "Alimento", quantityGrams: 100, role: "protein", weightBasis: "as_served" }] }],
    }),
  };
  return originalLoad.call(this, request, parent, isMain);
};
const { POST } = require("../src/app/api/profile/checkin/route.ts");
Module._load = originalLoad;

const base = {
  goal: initialProfile.primary_goal, daysPerWeek: 3, sessionDuration: 60, trainingPlace: "Casa", trainingEquipment: ["dumbbell"],
  foodRestrictions: [], injuries: [], selfReport: "actualizar", mode: "general", confirm: true,
};
function reset(changes = {}, missing = null) {
  profile = { ...initialProfile, ...changes }; absent = missing; writes = [];
}
async function submit(changes) {
  const payload = { ...base, ...changes };
  if (payload.confirm && payload.mode !== "nutrition") {
    const preview = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, confirm: false }) }));
    const proposal = await preview.json();
    assert.equal(preview.status, 200, JSON.stringify(proposal));
    assert.equal(writes.length, 0, "La propuesta no debe modificar datos");
    if (proposal.proposalToken) payload.proposalToken = proposal.proposalToken;
  }
  const response = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) }));
  const data = await response.json();
  assert.equal(response.status, 200, JSON.stringify(data));
  return data;
}
function wrote(table) {
  if (table === "workout_plan_versions") return writes.some((write) => write.table === "publish_checkin" && write.values.p_workout);
  if (table === "nutrition_plan_versions") return writes.some((write) => write.table === "publish_checkin" && write.values.p_nutrition);
  return writes.some((write) => write.table === table);
}
function lastProfileWrite() {
  const write = writes.filter((item) => item.table === "profiles" || item.table === "publish_checkin").at(-1);
  return write.table === "publish_checkin" ? write.values.p_profile_update : write.values;
}

async function main() {
  reset();
  premium = false;
  for (const mode of ["nutrition", "general"]) {
    const response = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...base, mode }) }));
    assert.equal(response.status, 403);
    assert.equal(writes.length, 0);
  }
  const freeWorkout = await submit({ mode: "workout", selfReport: "bien", confirm: false });
  assert.equal(freeWorkout.action, "recommendation");
  premium = true;
  reset({ nutrition_plan_review_needed: true });
  let result = await submit({ mode: "workout", selfReport: "bien", foodRestrictions: ["Gluten"], confirm: false });
  assert.equal(result.structuralChange, false);
  assert.deepEqual(result.changed, []);
  assert.equal(writes.length, 0);

  reset();
  result = await submit({ mode: "workout", selfReport: "bien", injuries: ["Hombro"], daysPerWeek: 2 });
  assert.equal(result.action, "profile_updated_plan_kept");
  assert.equal(wrote("workout_plan_versions"), false);
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);
  assert.equal(lastProfileWrite().days_per_week, 2);

  reset();
  result = await submit({ mode: "workout", selfReport: "bien" });
  assert.equal(result.action, "no_change");
  assert.equal(wrote("workout_plan_versions"), false);

  reset({ experience: "Entre 1 y 3 años", training_continuity: null, training_technique: null });
  result = await submit({ mode: "workout", selfReport: "bien", experience: "Entre 3 y 5 años", trainingContinuity: continuityOptions[0], trainingTechnique: techniqueOptions[0] });
  assert.equal(result.action, "profile_updated_plan_kept");
  assert.ok(result.changed.includes("continuidad del entrenamiento"));
  assert.equal(lastProfileWrite().experience, "Entre 3 y 5 años");
  assert.equal(lastProfileWrite().training_continuity, continuityOptions[0]);
  assert.equal(lastProfileWrite().training_technique, techniqueOptions[0]);
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);

  reset();
  result = await submit({ mode: "workout", selfReport: "bien", priorities: ["Pecho", "Bíceps"] });
  assert.ok(result.changed.includes("prioridades musculares"));
  assert.deepEqual(lastProfileWrite().priorities, ["pecho", "biceps"]);
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);
  reset({ workout_distribution: "full_body" });
  result = await submit({ mode: "workout", selfReport: "bien", workoutDistribution: "torso_leg_torso" });
  assert.ok(result.changed.includes("distribución de entrenamiento"));
  assert.equal(lastProfileWrite().workout_distribution, "torso_leg_torso");
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);
  reset({ workout_distribution: "torso_leg_torso" });
  await submit({ mode: "nutrition", workoutDistribution: "full_body" });
  assert.equal(lastProfileWrite().workout_distribution, "torso_leg_torso");
  reset({ workout_distribution_four: "automatic" });
  result = await submit({ mode: "workout", selfReport: "bien", daysPerWeek: 4, workoutDistributionFour: "full_body" });
  assert.ok(result.changed.includes("distribución de entrenamiento"));
  assert.equal(lastProfileWrite().workout_distribution_four, "full_body");
  reset({ workout_distribution_four: "muscle_groups" });
  await submit({ mode: "nutrition", workoutDistributionFour: "full_body" });
  assert.equal(lastProfileWrite().workout_distribution_four, "muscle_groups");
  reset({ workout_distribution_five: "automatic" });
  result = await submit({ mode: "workout", selfReport: "bien", daysPerWeek: 5, workoutDistributionFive: "upper_lower_push_pull" });
  assert.ok(result.changed.includes("distribución de entrenamiento"));
  assert.equal(lastProfileWrite().workout_distribution_five, "upper_lower_push_pull");
  reset({ workout_distribution_five: "muscle_groups" });
  await submit({ mode: "nutrition", workoutDistributionFive: "upper_lower_push_pull" });
  assert.equal(lastProfileWrite().workout_distribution_five, "muscle_groups");
  reset({ workout_distribution_six: "automatic" });
  result = await submit({ mode: "workout", selfReport: "bien", daysPerWeek: 6, workoutDistributionSix: "push_pull_legs" });
  assert.ok(result.changed.includes("distribución de entrenamiento"));
  assert.equal(lastProfileWrite().workout_distribution_six, "push_pull_legs");
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);
  reset({ workout_distribution_six: "muscle_groups" });
  await submit({ mode: "nutrition", workoutDistributionSix: "push_pull_legs" });
  assert.equal(lastProfileWrite().workout_distribution_six, "muscle_groups");
  reset();
  const invalidSix = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...base, workoutDistributionSix: "invalid" }) }));
  assert.equal(invalidSix.status, 400);
  assert.equal(writes.length, 0);
  reset({ priorities: ["piernas"] });
  await submit({ mode: "nutrition", priorities: ["Pecho"] });
  assert.deepEqual(lastProfileWrite().priorities, ["piernas"]);
  reset();
  const tooMany = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...base, priorities: ["Pecho", "Bíceps", "Piernas"] }) }));
  assert.equal(tooMany.status, 400);
  assert.equal(writes.length, 0);

  reset({ experience: "Entre 1 y 3 años", training_continuity: continuityOptions[1], training_technique: techniqueOptions[1] });
  await submit({ mode: "nutrition", experience: "Más de 5 años", trainingContinuity: continuityOptions[0], trainingTechnique: techniqueOptions[0] });
  assert.equal(lastProfileWrite().experience, "Entre 1 y 3 años");
  assert.equal(lastProfileWrite().training_continuity, continuityOptions[1]);
  assert.equal(lastProfileWrite().training_technique, techniqueOptions[1]);

  reset({ experience: "Entre 1 y 3 años", training_continuity: null, training_technique: null });
  const payload = { ...base, mode: "workout", confirm: false, trainingContinuity: continuityOptions[0], trainingTechnique: techniqueOptions[0] };
  const preview = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) }));
  const proposal = await preview.json();
  assert.equal(writes.length, 0);
  const stale = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, trainingTechnique: techniqueOptions[1], confirm: true, proposalToken: proposal.proposalToken }) }));
  assert.equal(stale.status, 409);
  assert.equal(writes.length, 0);

  reset();
  const priorityPayload = { ...base, mode: "workout", confirm: false, priorities: ["Pecho"] };
  const priorityPreview = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify(priorityPayload) }));
  const priorityProposal = await priorityPreview.json();
  assert.equal(writes.length, 0);
  const stalePriority = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...priorityPayload, priorities: ["Piernas"], confirm: true, proposalToken: priorityProposal.proposalToken }) }));
  assert.equal(stalePriority.status, 409);
  assert.equal(writes.length, 0);
  reset({ workout_distribution: "full_body" });
  const distributionPayload = { ...base, mode: "workout", confirm: false, workoutDistribution: "full_body" };
  const distributionPreview = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify(distributionPayload) }));
  const distributionProposal = await distributionPreview.json();
  const staleDistribution = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...distributionPayload, workoutDistribution: "torso_leg_torso", confirm: true, proposalToken: distributionProposal.proposalToken }) }));
  assert.equal(staleDistribution.status, 409);
  assert.equal(writes.length, 0);
  reset({ workout_distribution_four: "automatic" });
  const fourPayload = { ...base, daysPerWeek: 4, mode: "workout", confirm: false, workoutDistributionFour: "full_body" };
  const fourPreview = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify(fourPayload) }));
  const fourProposal = await fourPreview.json();
  const staleFour = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...fourPayload, workoutDistributionFour: "muscle_groups", confirm: true, proposalToken: fourProposal.proposalToken }) }));
  assert.equal(staleFour.status, 409);
  assert.equal(writes.length, 0);
  reset({ workout_distribution_five: "automatic" });
  const fivePayload = { ...base, daysPerWeek: 5, mode: "workout", confirm: false, workoutDistributionFive: "muscle_groups" };
  const fivePreview = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify(fivePayload) }));
  const fiveProposal = await fivePreview.json();
  const staleFive = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...fivePayload, workoutDistributionFive: "upper_lower_push_pull", confirm: true, proposalToken: fiveProposal.proposalToken }) }));
  assert.equal(staleFive.status, 409);
  assert.equal(writes.length, 0);
  reset({ workout_distribution_six: "automatic" });
  const sixPayload = { ...base, daysPerWeek: 6, mode: "workout", confirm: false, workoutDistributionSix: "push_pull_legs" };
  const sixPreview = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify(sixPayload) }));
  const sixProposal = await sixPreview.json();
  const staleSix = await POST(new Request("http://localhost/api/profile/checkin", { method: "POST", body: JSON.stringify({ ...sixPayload, workoutDistributionSix: "muscle_groups", confirm: true, proposalToken: sixProposal.proposalToken }) }));
  assert.equal(staleSix.status, 409);
  assert.equal(writes.length, 0);

  reset();
  result = await submit({ mode: "workout", selfReport: "actualizar" });
  assert.equal(result.action, "regenerated_workout");
  assert.equal(wrote("workout_plan_versions"), true, "Se puede actualizar aunque no hayan cambiado las respuestas");

  reset();
  result = await submit({ mode: "nutrition", goal: "Perder grasa", daysPerWeek: 6, injuries: ["Rodilla"] });
  assert.equal(result.action, "regenerated_nutrition");
  assert.ok(wrote("nutrition_plan_versions"));
  assert.equal(wrote("workout_plan_versions"), false);
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);
  const saved = lastProfileWrite();
  assert.equal(saved.days_per_week, 3);
  assert.deepEqual(saved.restrictions, []);

  reset({ nutrition_plan_review_needed: true });
  result = await submit({ mode: "workout", goal: "Perder grasa", foodRestrictions: ["Gluten"] });
  assert.equal(result.action, "regenerated_workout");
  assert.ok(wrote("workout_plan_versions"));
  assert.equal(wrote("nutrition_plan_versions"), false);
  assert.equal(lastProfileWrite().nutrition_plan_review_needed, true);

  reset({ workout_plan_review_needed: true });
  result = await submit({ mode: "nutrition", foodRestrictions: ["Gluten"] });
  assert.equal(result.action, "regenerated_nutrition");
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);

  reset();
  result = await submit({ mode: "general", goal: "Perder grasa" });
  assert.equal(result.action, "regenerated_both");
  assert.ok(wrote("nutrition_plan_versions") && wrote("workout_plan_versions"));
  assert.equal(lastProfileWrite().workout_plan_review_needed, false);
  assert.equal(lastProfileWrite().nutrition_plan_review_needed, false);

  reset({}, "nutrition_plans");
  result = await submit({ mode: "nutrition", goal: "Perder grasa" });
  assert.equal(result.action, "profile_updated_only");
  assert.deepEqual(result.changed, ["objetivo"]);
  assert.equal(lastProfileWrite().workout_plan_review_needed, true);
  assert.equal(lastProfileWrite().nutrition_plan_review_needed, true);
  assert.equal(wrote("workout_plan_versions"), false);

  console.log("Revisión simulada: mantener, actualizar, ámbitos y revisiones pendientes correctos.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
