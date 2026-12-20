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
let onboardingCookieToken;

function reset() {
  const answers = {
    sex: "Mujer", age: 30, height: 170, weight: 75, goal: "Salud",
    experience: "Principiante", daily_activity: "Moderada",
    training_place: "Casa", training_equipment: ["Sin material"],
    workout_planning_mode: "Manual",
  };
  db = {
    users: [],
    profiles: [],
    onboarding_sessions: [{ id: "session", status: "completed", session_token_hash: tokenHash, auth_user_id: userId, converted_user_id: null, expires_at: "2099-01-01", started_at: "2026-01-01" }],
    onboarding_answers: Object.entries(answers).map(([question_key, answer_value]) => ({ onboarding_session_id: "session", question_key, answer_value })),
    user_consents: [], body_measurements: [], workout_plans: [],
  };
  fault = null;
  cookiesDeleted = 0;
  onboardingCookieToken = null;
}

function query(table) {
  let action = "read";
  let payload;
  let single = false;
  let limit = Infinity;
  let ignoreDuplicates = false;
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
    upsert(value, options = {}) { action = "upsert"; payload = value; ignoreDuplicates = options.ignoreDuplicates === true; return this; },
    maybeSingle() { single = true; return this.run(); },
    single() { single = true; return this.run(); },
    then(resolve, reject) { return this.run().then(resolve, reject); },
    async run() {
      const key = table === "onboarding_sessions" && action === "update" && payload.status === "converted"
        ? "onboarding_sessions:finalize"
        : `${table}:${action}`;
      const failing = fault?.key === key;
      if (failing && !fault.after) { fault = null; return { data: null, error: { message: "simulated failure" } }; }
      let rows = db[table].filter((row) => filters.every((filter) => filter(row))).slice(0, limit);
      if (action === "update") rows.forEach((row) => Object.assign(row, payload));
      if (action === "insert" || action === "upsert") {
        const values = Array.isArray(payload) ? payload : [payload];
        const insertedRows = [];
        for (const value of values) {
          if (table === "users" && db.users.some((row) => row.id === value.id)) {
            if (ignoreDuplicates) continue;
            return { data: null, error: { message: "duplicate user" } };
          }
          if (table === "profiles" && db.profiles.some((row) => row.user_id === value.user_id)) return { data: null, error: { message: "duplicate profile" } };
          if (table === "body_measurements" && db.body_measurements.some((row) => row.user_id === value.user_id)) continue;
          if (table === "user_consents" && db.user_consents.some((row) => row.id === value.id)) continue;
          const inserted = { id: `${table}-${db[table].length}`, ...value };
          if (table === "onboarding_sessions") {
            Object.assign(inserted, { status: "active", expires_at: new Date(Date.now() + 86400000).toISOString(), auth_user_id: null, converted_user_id: null, started_at: new Date().toISOString() });
          }
          db[table].push(inserted);
          insertedRows.push(inserted);
        }
        rows = insertedRows;
      }
      if (failing) { fault = null; return { data: null, error: { message: "response lost" } }; }
      return { data: single ? (rows[0] ? { ...rows[0] } : null) : rows.map((row) => ({ ...row })), error: null };
    },
  };
}

async function convertAtomically(name, args) {
  assert.equal(name, "convert_onboarding_session");
  if (fault?.key === "rpc" && !fault.after) {
    fault = null;
    return { data: null, error: { message: "simulated transaction failure" } };
  }
  if (!db.users.some((row) => row.id === args.p_user_id)) return { data: "user_missing", error: null };
  const session = db.onboarding_sessions.find((row) => row.id === args.p_session_id);
  if (!session || !["completed", "converted"].includes(session.status)) return { data: "invalid_session", error: null };
  if (session.expires_at <= new Date().toISOString() && session.converted_user_id !== args.p_user_id) return { data: "expired", error: null };
  if (session.auth_user_id && session.auth_user_id !== args.p_user_id) return { data: "invalid_session", error: null };
  if (session.converted_user_id && session.converted_user_id !== args.p_user_id) return { data: "invalid_session", error: null };
  if (db.user_consents.some((row) => row.user_id === args.p_user_id && row.consent_type === "privacy_policy" && !row.accepted)) return { data: "consent_withdrawn", error: null };
  const existingProfile = db.profiles.find((row) => row.user_id === args.p_user_id);
  if (!existingProfile) db.profiles.push(args.p_profile);
  for (const consentType of ["privacy_policy", "terms_conditions"]) {
    if (!db.user_consents.some((row) => row.user_id === args.p_user_id && row.consent_type === consentType)) {
      db.user_consents.push({ user_id: args.p_user_id, consent_type: consentType, accepted: true });
    }
  }
  if (!db.body_measurements.some((row) => row.user_id === args.p_user_id)) {
    db.body_measurements.push({ user_id: args.p_user_id, weight_kg: existingProfile?.current_weight_kg ?? args.p_profile.current_weight_kg });
  }
  session.auth_user_id = args.p_user_id;
  session.converted_user_id = args.p_user_id;
  session.status = "converted";
  const result = `converted:${existingProfile?.workout_planning_mode ?? args.p_profile.workout_planning_mode}`;
  if (fault?.key === "rpc" && fault.after) {
    fault = null;
    return { data: null, error: { message: "response lost after commit" } };
  }
  return { data: result, error: null };
}

const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: {
    getUser: async () => ({ data: { user: { id: userId, email: "ejemplo@example.test", user_metadata: { name: "Ejemplo" } } } }),
    exchangeCodeForSession: async () => ({ data: { session: { user: { id: userId, user_metadata: {} } } }, error: null }),
    updateUser: async () => ({ error: null }),
  } }) };
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({ from: query, rpc: convertAtomically, auth: { admin: { getUserById: async () => ({ data: { user: { id: userId } }, error: null }) } } }) };
  if (request === "next/headers") return { cookies: async () => ({ get: (name) => name === "momentum_onboarding_token" && onboardingCookieToken ? { value: onboardingCookieToken } : undefined }) };
  return originalLoad.call(this, request, parent, isMain);
};
const { POST: convert } = require("../src/app/api/onboarding/convert/route.ts");
const { POST: createSession } = require("../src/app/api/onboarding/session/route.ts");
const { POST: saveAnswer } = require("../src/app/api/onboarding/answer/route.ts");
const { POST: complete } = require("../src/app/api/onboarding/complete/route.ts");
const { POST: bind } = require("../src/app/api/onboarding/bind/route.ts");
const { GET: callback } = require("../src/app/auth/callback/route.ts");
Module._load = originalLoad;

function request(withToken = true, resumeConversion = false) {
  return requestWithSessionToken(withToken ? token : undefined, resumeConversion);
}
function requestWithSessionToken(sessionToken, resumeConversion = false) {
  return new Request("http://localhost/api/onboarding/convert", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...(sessionToken ? { sessionToken } : {}), resumeConversion }) });
}
async function call(withToken = true, resumeConversion = false) {
  const response = await convert(request(withToken, resumeConversion));
  if (response.headers.get("set-cookie")) cookiesDeleted++;
  return { status: response.status, body: await response.json() };
}
async function createSessionRequest(restart = false) {
  return createSession(new Request("http://localhost/api/onboarding/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ restart }),
  }));
}
async function saveAnswerRequest(sessionToken) {
  return saveAnswer(new Request("http://localhost/api/onboarding/answer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sessionToken, questionKey: "goal", answerValue: "Salud", answerType: "single_select" }),
  }));
}

async function main() {
  const originalError = console.error;
  console.error = () => {};
  try {
    reset();
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "training_readiness", answer_value: "regular_multiple_years" });
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "training_technique", answer_value: "dato legado" });
    assert.equal((await call()).status, 200);
    assert.equal(db.profiles[0].experience, "Entre 3 y 5 años");
    assert.equal(db.profiles[0].training_continuity, "Entreno fuerza de forma regular actualmente");
    assert.deepEqual(db.users, [{ id: userId, email: "ejemplo@example.test" }]);
    assert.equal("training_technique" in db.profiles[0], false);
    assert.equal("motivation" in db.profiles[0], false);
    reset();
    db.onboarding_answers.find((answer) => answer.question_key === "workout_planning_mode").answer_value = "Automática";
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "days_per_week", answer_value: "3 días" });
    db.onboarding_answers.push({ onboarding_session_id: "session", question_key: "workout_distribution", answer_value: "torso_leg_torso" });
    assert.equal((await call()).status, 200);
    assert.equal(db.profiles[0].workout_distribution, "torso_leg_torso");
    reset();
    db.onboarding_sessions[0].converted_user_id = userId;
    const newToken = "b".repeat(64);
    const newTokenHash = createHash("sha256").update(newToken).digest("hex");
    db.onboarding_sessions.push({ id: "new-session", status: "completed", session_token_hash: newTokenHash, auth_user_id: userId, converted_user_id: null, expires_at: "2099-01-01", started_at: "2026-02-01" });
    const newSessionAnswers = db.onboarding_answers.map((answer) => ({ ...answer, onboarding_session_id: "new-session" }));
    newSessionAnswers.find((answer) => answer.question_key === "sex").answer_value = "Hombre";
    newSessionAnswers.find((answer) => answer.question_key === "age").answer_value = 42;
    db.onboarding_answers.push(...newSessionAnswers);
    assert.equal((await convert(requestWithSessionToken(newToken))).status, 200);
    assert.equal(db.profiles[0].age, 42);
    assert.equal(db.onboarding_sessions[0].status, "completed");
    assert.equal(db.onboarding_sessions[1].status, "converted");
    reset();
    onboardingCookieToken = token;
    const restartedSessionResponse = await createSessionRequest(true);
    const restartedSession = await restartedSessionResponse.json();
    assert.equal(restartedSessionResponse.status, 201);
    assert.notEqual(restartedSession.sessionToken, token);
    assert.equal(db.onboarding_sessions.length, 2);
    reset();
    db.onboarding_sessions[0].status = "active";
    onboardingCookieToken = token;
    const reusedActiveResponse = await createSessionRequest();
    const reusedActive = await reusedActiveResponse.json();
    assert.equal(reusedActive.sessionToken, token);
    assert.equal(db.onboarding_sessions.length, 1);
    reset();
    onboardingCookieToken = token;
    const completedSessionResponse = await createSessionRequest();
    const replacementAfterCompletion = await completedSessionResponse.json();
    assert.notEqual(replacementAfterCompletion.sessionToken, token);
    assert.equal(db.onboarding_sessions.length, 2);
    reset();
    db.onboarding_sessions[0].status = "active";
    db.onboarding_sessions[0].expires_at = "2020-01-01";
    onboardingCookieToken = token;
    const expiredSessionResponse = await createSessionRequest();
    const replacementAfterExpiry = await expiredSessionResponse.json();
    assert.notEqual(replacementAfterExpiry.sessionToken, token);
    assert.equal(db.onboarding_sessions.length, 2);
    reset();
    onboardingCookieToken = token;
    fault = { key: "onboarding_sessions:read", after: false };
    const sessionReadFailure = await createSessionRequest();
    assert.equal(sessionReadFailure.status, 503);
    assert.equal(db.onboarding_sessions.length, 1);
    reset();
    fault = { key: "onboarding_sessions:read", after: false };
    assert.equal((await saveAnswerRequest(token)).status, 503);
    assert.equal(db.onboarding_answers.length, 10);
    reset();
    assert.equal((await saveAnswerRequest("z".repeat(64))).status, 401);
    db.onboarding_sessions[0].status = "active";
    assert.equal((await saveAnswerRequest(token)).status, 200);
    assert.equal(db.onboarding_answers.length, 11);
    reset();
    db.onboarding_answers.find((answer) => answer.question_key === "age").answer_value = 17;
    assert.equal((await call()).status, 400);
    assert.equal(db.onboarding_sessions[0].converted_user_id, null);
    assert.equal(db.profiles.length, 0);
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

    reset();
    fault = { key: "users:upsert", after: false };
    assert.equal((await call()).status, 503);
    assert.equal(db.users.length, 0);
    assert.equal(db.profiles.length, 0);

    reset();
    fault = { key: "rpc", after: false };
    assert.equal((await call()).status, 503);
    assert.equal(db.profiles.length, 0);
    assert.equal(db.user_consents.length, 0);
    assert.equal(db.body_measurements.length, 0);
    assert.equal(db.onboarding_sessions[0].converted_user_id, null);
    assert.deepEqual((await call(false)).body, { converted: true, planningMode: "manual" });

    reset();
    fault = { key: "rpc", after: true };
    assert.equal((await call()).status, 503);
    assert.equal(db.onboarding_sessions[0].status, "converted");
    assert.deepEqual((await call()).body, { converted: true, planningMode: "manual" });
    assert.equal(db.user_consents.length, 2);
    assert.equal(db.body_measurements.length, 1);

    reset();
    const concurrent = await Promise.all([call(), call()]);
    assert.ok(concurrent.every((result) => result.status === 200));
    assert.equal(db.user_consents.length, 2);
    assert.equal(db.body_measurements.length, 1);
    assert.equal(db.profiles.length, 1);

    reset();
    db.onboarding_sessions[0].converted_user_id = userId;
    db.onboarding_sessions[0].expires_at = "2020-01-01";
    assert.deepEqual((await call()).body, { converted: true, planningMode: "manual" });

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
    const googleCallback = await callback(new Request(`http://localhost/auth/callback?code=example&oauth=google&flow=signup&terms_accepted=1&onboarding_token=${token}`));
    assert.match(googleCallback.headers.get("location"), /\/login\?oauth=1/);
    assert.equal(db.onboarding_sessions[0].auth_user_id, userId);
  } finally {
    console.error = originalError;
  }
  console.log("Alta inicial: reintentos, respuesta perdida y perfiles existentes verificados con datos ficticios.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
