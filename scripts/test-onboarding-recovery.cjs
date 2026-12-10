/* eslint-disable @typescript-eslint/no-require-imports -- Routes run against an in-memory database. */
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const Module = require("node:module");

const userId = "11111111-1111-4111-8111-111111111111";
const token = "a".repeat(64);
const tokenHash = createHash("sha256").update(token).digest("hex");
let db;
let fault;
let cookiesDeleted;
let consentGate;

function reset() {
  const answers = {
    sex: "Mujer", age: 30, height: 170, weight: 75, goal: "Salud",
    experience: "Principiante", daily_activity: "Moderada", sleep: "7 - 8",
    training_place: "Casa", training_equipment: ["Sin material"],
    workout_planning_mode: "Manual",
  };
  db = {
    profiles: [],
    onboarding_sessions: [{ id: "session", status: "completed", session_token_hash: tokenHash, auth_user_id: userId, converted_user_id: null, expires_at: "2099-01-01", started_at: "2026-01-01" }],
    onboarding_answers: Object.entries(answers).map(([question_key, answer_value]) => ({ onboarding_session_id: "session", question_key, answer_value })),
    user_consents: [], body_measurements: [], workout_plans: [],
  };
  fault = null;
  consentGate = null;
  cookiesDeleted = 0;
}

function query(table) {
  let action = "read";
  let payload;
  let single = false;
  let limit = Infinity;
  const filters = [];
  return {
    select() { return this; },
    eq(field, value) { filters.push((row) => row[field] === value); return this; },
    is(field, value) { filters.push((row) => row[field] === value); return this; },
    in(field, values) { filters.push((row) => values.includes(row[field])); return this; },
    gt(field, value) { filters.push((row) => row[field] > value); return this; },
    or(expression) {
      const field = expression.split(".")[0];
      const value = expression.split(".eq.")[1];
      filters.push((row) => row[field] === null || row[field] === value);
      return this;
    },
    order() { return this; },
    limit(value) { limit = value; return this; },
    update(value) { action = "update"; payload = value; return this; },
    insert(value) { action = "insert"; payload = value; return this; },
    upsert(value) { action = "upsert"; payload = value; return this; },
    maybeSingle() { single = true; return this.run(); },
    then(resolve, reject) { return this.run().then(resolve, reject); },
    async run() {
      const key = table === "onboarding_sessions" && action === "update" && payload.status === "converted"
        ? "onboarding_sessions:finalize"
        : `${table}:${action}`;
      const failing = fault?.key === key;
      if (failing && !fault.after) { fault = null; return { data: null, error: { message: "simulated failure" } }; }
      let rows = db[table].filter((row) => filters.every((filter) => filter(row))).slice(0, limit);
      if (table === "user_consents" && action === "read" && consentGate) {
        rows = rows.map((row) => ({ ...row }));
        const gate = consentGate;
        if (++gate.arrivals === 2) {
          consentGate = null;
          gate.release();
        }
        await gate.ready;
      }
      if (action === "update") rows.forEach((row) => Object.assign(row, payload));
      if (action === "insert" || action === "upsert") {
        const values = Array.isArray(payload) ? payload : [payload];
        for (const value of values) {
          if (table === "profiles" && db.profiles.some((row) => row.user_id === value.user_id)) return { data: null, error: { message: "duplicate profile" } };
          if (table === "body_measurements" && db.body_measurements.some((row) => row.user_id === value.user_id)) continue;
          if (table === "user_consents" && db.user_consents.some((row) => row.id === value.id)) continue;
          db[table].push({ id: `${table}-${db[table].length}`, ...value });
        }
        rows = values;
      }
      if (failing) { fault = null; return { data: null, error: { message: "response lost" } }; }
      return { data: single ? (rows[0] ? { ...rows[0] } : null) : rows.map((row) => ({ ...row })), error: null };
    },
  };
}

const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: {
    getUser: async () => ({ data: { user: { id: userId, user_metadata: { name: "Ejemplo" } } } }),
    exchangeCodeForSession: async () => ({ data: { session: { user: { id: userId } } }, error: null }),
  } }) };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({ from: query, auth: { admin: { getUserById: async () => ({ data: { user: { id: userId } }, error: null }) } } }) };
  if (request === "next/headers") return { cookies: async () => ({ get: () => undefined }) };
  return originalLoad.call(this, request, parent, isMain);
};
const { POST: convert } = require("../src/app/api/onboarding/convert/route.ts");
const { POST: complete } = require("../src/app/api/onboarding/complete/route.ts");
const { POST: bind } = require("../src/app/api/onboarding/bind/route.ts");
const { GET: callback } = require("../src/app/auth/callback/route.ts");
Module._load = originalLoad;

function request(withToken = true, resumeConversion = false) {
  return new Request("http://localhost/api/onboarding/convert", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...(withToken ? { sessionToken: token } : {}), resumeConversion }) });
}
async function call(withToken = true, resumeConversion = false) {
  const response = await convert(request(withToken, resumeConversion));
  if (response.headers.get("set-cookie")) cookiesDeleted++;
  return { status: response.status, body: await response.json() };
}

async function main() {
  const originalError = console.error;
  console.error = () => {};
  try {
    reset();
    db.onboarding_answers.find((answer) => answer.question_key === "workout_planning_mode").answer_value = "Automática";
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "days_per_week", answer_value: "3 días" });
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution", answer_value: "torso_leg_torso" });
    assert.equal((await call()).status, 200);
    assert.equal(db.profiles[0].workout_distribution, "torso_leg_torso");
    reset();
    db.onboarding_answers.find((answer) => answer.question_key === "workout_planning_mode").answer_value = "Automática";
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "days_per_week", answer_value: "4 días" });
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution_four", answer_value: "full_body" });
    assert.equal((await call()).status, 200);
    assert.equal(db.profiles[0].workout_distribution_four, "full_body");
    assert.equal(db.profiles[0].workout_distribution, "full_body");
    reset();
    db.onboarding_answers.find((answer) => answer.question_key === "workout_planning_mode").answer_value = "Automática";
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "days_per_week", answer_value: "5 días" });
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution_five", answer_value: "upper_lower_push_pull" });
    assert.equal((await call()).status, 200);
    assert.equal(db.profiles[0].workout_distribution_five, "upper_lower_push_pull");
    reset();
    db.onboarding_answers.find((answer) => answer.question_key === "workout_planning_mode").answer_value = "Automática";
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "days_per_week", answer_value: "6 días" });
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution_six", answer_value: "push_pull_legs" });
    assert.equal((await call()).status, 200);
    assert.equal(db.profiles[0].workout_distribution_six, "push_pull_legs");
    assert.equal(db.profiles[0].workout_distribution_five, "automatic");
    reset();
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "days_per_week", answer_value: "6 días" });
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution_six", answer_value: "muscle_groups" });
    assert.equal((await call()).status, 200);
    assert.equal(db.profiles[0].workout_distribution_six, "automatic");
    reset();
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution_six", answer_value: "invalid" });
    assert.equal((await call()).status, 400);
    assert.equal(db.profiles.length, 0);
    reset();
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution_five", answer_value: "invalid" });
    assert.equal((await call()).status, 400);
    assert.equal(db.profiles.length, 0);
    reset();
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution", answer_value: "invalid" });
    assert.equal((await call()).status, 400);
    assert.equal(db.profiles.length, 0);
    reset();
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "priorities", answer_value: ["Pecho", "Bíceps"] });
    assert.equal((await call()).status, 200);
    assert.deepEqual(db.profiles[0].priorities, ["pecho", "biceps"]);
    reset();
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "priorities", answer_value: ["Pecho", "Bíceps", "Piernas"] });
    assert.equal((await call()).status, 400);
    assert.equal(db.profiles.length, 0);
    reset();
    assert.deepEqual((await call()).body, { converted: true, planningMode: "manual" });
    assert.equal(db.onboarding_sessions[0].status, "converted");
    assert.equal(db.user_consents.length, 2);
    assert.equal(db.body_measurements.length, 1);
    assert.equal(cookiesDeleted, 1);

    for (const [key, after] of [
      ["user_consents:read", false], ["user_consents:upsert", true],
      ["profiles:insert", true], ["body_measurements:read", false],
      ["body_measurements:upsert", false], ["body_measurements:upsert", true],
      ["onboarding_sessions:finalize", false],
    ]) {
      reset();
      fault = { key, after };
      assert.equal((await call()).status, 500, key);
      assert.deepEqual((await call(false)).body, { converted: true, planningMode: "manual" }, key);
      assert.equal(db.user_consents.length, 2, key);
      assert.equal(db.body_measurements.length, 1, key);
      assert.equal(db.profiles.length, 1, key);
      assert.equal(db.onboarding_sessions[0].status, "converted", key);
    }

    reset();
      db.onboarding_sessions[0].converted_user_id = userId;
      let release;
      const ready = new Promise((resolve) => { release = resolve; });
      consentGate = { arrivals: 0, ready, release };
      const concurrent = await Promise.all([call(), call()]);
      assert.ok(concurrent.some((result) => result.status === 200));
      assert.equal(db.user_consents.length, 2);
      assert.equal(db.body_measurements.length, 1);
      assert.equal(db.profiles.length, 1);

      reset();
    fault = { key: "onboarding_sessions:update", after: true };
    assert.equal((await call()).status, 500);
    assert.equal((await call(false)).status, 200);
    assert.equal(db.profiles.length, 1);

    reset();
    fault = { key: "onboarding_sessions:finalize", after: true };
    assert.equal((await call()).status, 500);
    assert.equal(db.onboarding_sessions[0].status, "converted");
    assert.deepEqual((await call()).body, { converted: true, planningMode: "manual" });
    assert.equal(db.user_consents.length, 2);
    assert.equal(db.body_measurements.length, 1);

    reset();
    fault = { key: "body_measurements:upsert", after: false };
    assert.equal((await call()).status, 500);
    db.profiles[0].current_weight_kg = 81;
    db.onboarding_sessions[0].expires_at = "2020-01-01";
    assert.deepEqual((await call(false)).body, { converted: true, planningMode: "manual" });
    assert.equal(db.profiles[0].current_weight_kg, 81);
    assert.equal(db.body_measurements[0].weight_kg, 81);

    reset();
    db.user_consents.push({ user_id: userId, consent_type: "privacy_policy", accepted: false });
    assert.equal((await call()).status, 409);
    assert.equal(db.user_consents.length, 1);
    assert.equal(db.profiles.length, 0);

    reset();
    db.profiles.push({ user_id: userId, current_weight_kg: 99, workout_planning_mode: "auto" });
    assert.deepEqual((await call()).body, { converted: false, profileExists: true });
    assert.equal(db.profiles[0].current_weight_kg, 99);
    assert.equal(db.user_consents.length, 0);

    reset();
    await call();
    assert.deepEqual((await call()).body, { converted: true, planningMode: "manual" });
    assert.deepEqual((await call(false)).body, { converted: false, profileExists: true });
    assert.deepEqual((await call(false, true)).body, { converted: true, planningMode: "manual" });
    db.workout_plans.push({ id: "plan", user_id: userId });
    assert.deepEqual((await call()).body, { converted: false, profileExists: true });
    assert.deepEqual((await call(false, true)).body, { converted: false, profileExists: true });

    reset();
    db.onboarding_sessions[0].auth_user_id = "another-user";
    assert.equal((await call()).status, 401);
    assert.equal(db.profiles.length, 0);
    assert.equal(db.onboarding_sessions[0].converted_user_id, null);

    reset();
    db.onboarding_sessions[0].status = "active";
    assert.equal((await complete(request())).status, 200);
    assert.equal((await complete(request())).status, 200);
    db.onboarding_sessions[0].expires_at = "2020-01-01";
    assert.equal((await complete(request())).status, 401);

    reset();
    db.onboarding_sessions[0].auth_user_id = "another-user";
    const bindingRequest = () => new Request("http://localhost/api/onboarding/bind", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionToken: token, userId }),
    });
    assert.equal((await bind(bindingRequest())).status, 404);
    assert.equal(db.onboarding_sessions[0].auth_user_id, "another-user");
    const callbackResponse = await callback(new Request(`http://localhost/auth/callback?code=example&onboarding_token=${token}`));
    assert.match(callbackResponse.headers.get("location"), /binding_failed=1/);
    assert.match(callbackResponse.headers.get("set-cookie"), /momentum_onboarding_token=/);
    assert.equal(db.onboarding_sessions[0].auth_user_id, "another-user");

    reset();
    db.onboarding_sessions[0].auth_user_id = null;
    assert.equal((await bind(bindingRequest())).status, 200);
    assert.equal(db.onboarding_sessions[0].auth_user_id, userId);
  } finally {
    console.error = originalError;
  }
  console.log("Alta inicial: reintentos, respuesta perdida y perfiles existentes verificados con datos ficticios.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
