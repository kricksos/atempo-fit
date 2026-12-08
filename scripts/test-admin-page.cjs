/* eslint-disable @typescript-eslint/no-require-imports -- Data and authentication are simulated for this server test. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const now = Date.now();
const users = Array.from({ length: 1005 }, (_, i) => ({
  id: `u${String(i).padStart(4, "0")}`, created_at: new Date(now - 86400000).toISOString(),
}));
const profiles = users.map((user, i) => ({
  user_id: user.id, name: `Usuario ${i}`, subscription_plan: i === 1004 ? "monthly" : "free",
  subscription_status: "active", subscription_auto_renew: true,
}));
const plans = users.map((user, i) => ({ id: `plan${i}`, user_id: user.id, active: true }));
const sessions = [
  ...Array.from({ length: 1001 }, () => ({ id: "s", completed: true, completed_at: new Date(now - 86400000).toISOString() })),
  { id: "old", completed: true, completed_at: new Date(now - 15 * 86400000).toISOString() },
];
const analyticsEvents = Array.from({ length: 1002 }, (_, i) => ({
  id: `e${String(i).padStart(4, "0")}`, user_id: i === 1001 ? "u0000" : "u0001",
  event_name: "workout_completed", created_at: new Date(now - 86400000).toISOString(),
  metadata: { duration_minutes: i === 1001 ? 600 : 30 },
}));
const consents = users.map((user, i) => ({
  id: `c${String(i).padStart(4, "0")}`, user_id: user.id, accepted: true,
  consent_type: "analytics", accepted_at: new Date(now - 2 * 86400000).toISOString(),
}));
consents.unshift({ id: "new", user_id: "u0000", accepted: false, consent_type: "analytics", accepted_at: new Date(now - 86400000).toISOString() });
const rows = { profiles, workout_plans: plans, nutrition_plans: plans, workout_sessions: sessions, analytics_events: analyticsEvents, user_consents: consents };
let profilePageFails = false;
let profilePages = 0;
const pageCounts = { analytics_events: 0, user_consents: 0 };
let analyticsColumns;
const authPages = [];
function query(table) {
  let filters = [];
  let from = 0;
  let to = Infinity;
  let countRequested = false;
  let head = false;
  const builder = {
    select(columns, options = {}) { if (table === "analytics_events") analyticsColumns = columns; countRequested = options.count === "exact"; head = options.head === true; return this; },
    eq(key, value) { filters.push((row) => row[key] === value); return this; },
    gte(key, value) { filters.push((row) => row[key] >= value); return this; },
    lte(key, value) { filters.push((row) => row[key] <= value); return this; },
    order() { return this; },
    range(start, end) { from = start; to = end; return this; },
    then(resolve, reject) {
      if (table === "profiles") {
        profilePages++;
        if (profilePageFails && from > 0) return Promise.resolve({ data: null, count: null, error: { message: "simulated database failure" } }).then(resolve, reject);
      }
      if (table in pageCounts) pageCounts[table]++;
      const selected = rows[table].filter((row) => filters.every((filter) => filter(row)));
      const data = head ? null : selected.slice(from, Math.min(to + 1, from + 600));
      return Promise.resolve({ data, count: countRequested ? selected.length : null, error: null }).then(resolve, reject);
    },
  };
  return builder;
}
const db = {
  from: query,
  auth: { admin: { async listUsers({ page, perPage }) {
    authPages.push(page);
    return { data: { users: users.slice((page - 1) * perPage, page * perPage) }, error: null };
  } } },
};
function AdminWorkspace() { return null; }
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => db };
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { email: "admin@example.test" } } }) } }) };
  if (request === "@/lib/admin-access") return { isAdminUser: () => true };
  if (request === "@/lib/premium-gifts-server") return { premiumGiftsEnabled: () => false };
  if (request === "@/components/admin-workspace") return { AdminWorkspace };
  if (request === "@/components/navigation-control") return { NavigationLink: () => null };
  return originalLoad.call(this, request, parent, isMain);
};
const page = require("../src/app/admin/page.tsx").default;
Module._load = originalLoad;

function findWorkspace(node) {
  if (!node || typeof node !== "object") return null;
  if (node.type === AdminWorkspace) return node.props;
  const children = node.props?.children;
  for (const child of Array.isArray(children) ? children : [children]) {
    const found = findWorkspace(child);
    if (found) return found;
  }
  return null;
}

async function main() {
  const workspace = findWorkspace(await page());
  assert.ok(workspace);
  assert.deepEqual(authPages, [1, 2]);
  assert.equal(profilePages, 2);
  assert.equal(workspace.users.length, 1005);
  assert.deepEqual(workspace.overview.registrations, { 7: 1005, 30: 1005 });
  assert.deepEqual(workspace.overview.sessions, { 7: 1001, 30: 1002 });
  assert.equal(workspace.overview.paidAccess, 1);
  assert.equal(workspace.overview.bothPlans, 1005);
  assert.equal(workspace.analytics.consentedUsers, 1004);
  assert.equal(workspace.analytics.periods[7].completed, 1001);
  assert.equal(workspace.analytics.periods[7].trainedUsers, 1);
  assert.equal(workspace.analytics.periods[7].averageWorkoutMinutes, 30);
  assert.equal(workspace.analytics.periods[7].workoutsWithDuration, 1001);
  assert.match(analyticsColumns, /\bmetadata\b/);
  assert.equal(pageCounts.analytics_events, 2);
  assert.equal(pageCounts.user_consents, 2);
  profilePageFails = true;
  await assert.rejects(() => page(), /simulated database failure/);
  console.log("Administración: paginación, recuentos completos y errores de consulta comprobados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
