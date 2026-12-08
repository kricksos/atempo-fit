/* eslint-disable @typescript-eslint/no-require-imports -- Authentication and database are simulated. */
const assert = require("node:assert/strict");
const Module = require("node:module");

const users = Array.from({ length: 1005 }, (_, i) => ({ id: `u${i}`, email: `user${i}@example.test` }));
const rows = {
  profiles: users.map((user, i) => ({ user_id: user.id, name: `Usuario ${i}`, primary_goal: "Mantener peso" })),
  workout_plans: users.map((user, i) => ({ id: `w${i}`, user_id: user.id, active: true })),
  nutrition_plans: [{ id: "n1", user_id: "u1004", active: true }],
};
let fail = false;
let admin = true;
let authenticated = true;
const authPages = [];
function query(table) {
  let from = 0;
  let to = Infinity;
  let filters = [];
  return {
    select() { return this; },
    eq(key, value) { filters.push((row) => row[key] === value); return this; },
    order() { return this; },
    range(start, end) { from = start; to = end; return this; },
    then(resolve, reject) {
      if (fail && table === "profiles" && from > 0) return Promise.resolve({ data: null, count: null, error: { message: "simulated database failure" } }).then(resolve, reject);
      const selected = rows[table].filter((row) => filters.every((filter) => filter(row)));
      return Promise.resolve({ data: selected.slice(from, Math.min(to + 1, from + 600)), count: selected.length, error: null }).then(resolve, reject);
    },
  };
}
const db = {
  from: query,
  auth: { admin: { async listUsers({ page, perPage }) {
    authPages.push(page);
    return { data: { users: users.slice((page - 1) * perPage, page * perPage) }, error: null };
  } } },
};
function AdminPlanning() { return null; }
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => db };
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: authenticated ? { email: "admin@example.test" } : null } }) } }) };
  if (request === "@/lib/admin-access") return { isAdminUser: () => admin };
  if (request === "@/components/admin-planning") return { AdminPlanning };
  if (request === "next/navigation") return { redirect: (path) => { throw new Error(`redirect:${path}`); } };
  return originalLoad.call(this, request, parent, isMain);
};
const page = require("../src/app/admin/plans/page.tsx").default;
Module._load = originalLoad;

function findPlanning(node) {
  if (!node || typeof node !== "object") return null;
  if (node.type === AdminPlanning) return node.props;
  const children = node.props?.children;
  for (const child of Array.isArray(children) ? children : [children]) {
    const found = findPlanning(child);
    if (found) return found;
  }
  return null;
}

async function main() {
  const planning = findPlanning(await page());
  assert.ok(planning);
  assert.deepEqual(authPages, [1, 2]);
  assert.equal(planning.users.length, 1005);
  assert.deepEqual(planning.users[1004], { id: "u1004", name: "Usuario 1004", email: "user1004@example.test", goal: "Mantener peso", workout: true, nutrition: true });
  assert.equal(planning.users[0].nutrition, false);
  fail = true;
  await assert.rejects(() => page(), /simulated database failure/);
  authenticated = false;
  await assert.rejects(() => page(), /redirect:\/login/);
  authenticated = true;
  admin = false;
  await assert.rejects(() => page(), /redirect:\/dashboard/);
  console.log("Planificación: paginación, estados, autorización y errores comprobados.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
