/* eslint-disable @typescript-eslint/no-require-imports -- Routes use synthetic Stripe and database clients. */
const assert = require("node:assert/strict");
const Module = require("node:module");

process.env.NODE_ENV = "development";
process.env.PREMIUM_GIFTS_ENABLED = "true";
process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_fixture";

const freeId = "11111111-1111-4111-8111-111111111111";
const paidId = "22222222-2222-4222-8222-222222222222";
const adminId = "33333333-3333-4333-8333-333333333333";
const assignedId = "44444444-4444-4444-8444-444444444444";
const missingProfileId = "55555555-5555-4555-8555-555555555555";
const nowSeconds = Math.floor(Date.now() / 1000);
const periodEnd = nowSeconds + 30 * 86400;
let user = { id: adminId, email: "admin@example.test", admin: true };
let serial = 0;
let failGiftSave = false;
let failRevocationSave = false;
let trialEndUpdates = 0;
const tables = {
  profiles: [
    { user_id: freeId, subscription_plan: "free", subscription_status: "pending", subscription_renews_at: null, subscription_auto_renew: false, stripe_subscription_id: null },
    { user_id: paidId, subscription_plan: "monthly", subscription_status: "active", subscription_renews_at: new Date(periodEnd * 1000).toISOString(), subscription_auto_renew: true, stripe_subscription_id: "sub_paid" },
    { user_id: assignedId, subscription_plan: "free", subscription_status: "pending", subscription_renews_at: null, subscription_auto_renew: false, stripe_subscription_id: null },
  ],
  premium_gifts: [],
  premium_gift_operation_locks: [],
  stripe_webhook_events: [],
  audit_events: [],
};

function query(table) {
  const rows = tables[table];
  assert.ok(rows, `Unexpected table ${table}`);
  let action = "select";
  let payload;
  const filters = [];
  let performed = false;
  let result;
  function run() {
    if (performed) return result;
    performed = true;
    const matched = rows.filter((row) => filters.every((filter) => filter(row)));
    if (action === "insert") {
      if (table === "premium_gift_operation_locks" && rows.some((row) => row.user_id === payload.user_id)) return result = { data: null, error: { code: "23505" } };
      if (table === "premium_gifts" && rows.some((row) => row.user_id === payload.user_id && ["preparing", "active"].includes(row.status))) return result = { data: null, error: { code: "23505" } };
      const row = { id: `00000000-0000-4000-8000-${String(++serial).padStart(12, "0")}`, token: `token_${serial}`, processed: false, ...payload };
      rows.push(row);
      return result = { data: [row], error: null };
    }
    if (action === "update" && table === "premium_gifts" && payload.stripe_schedule_id && failGiftSave) {
      failGiftSave = false;
      return result = { data: null, error: new Error("simulated database failure") };
    }
    if (action === "update" && table === "premium_gifts" && payload.status === "revoked" && failRevocationSave) {
      failRevocationSave = false;
      return result = { data: null, error: new Error("simulated revocation failure") };
    }
    if (action === "update") for (const row of matched) Object.assign(row, payload);
    if (action === "delete") for (const row of matched) rows.splice(rows.indexOf(row), 1);
    return result = { data: matched, error: null };
  }
  const builder = {
    select() { return this; },
    eq(key, value) { filters.push((row) => row[key] === value); return this; },
    is(key, value) { filters.push((row) => row[key] === value); return this; },
    in(key, values) { filters.push((row) => values.includes(row[key])); return this; },
    gt(key, value) { filters.push((row) => row[key] > value); return this; },
    insert(value) { action = "insert"; payload = value; return this; },
    update(value) { action = "update"; payload = value; return this; },
    delete() { action = "delete"; return this; },
    async maybeSingle() { const value = run(); return { ...value, data: value.data?.[0] ?? null }; },
    async single() { const value = run(); return { ...value, data: value.data?.[0] ?? null }; },
    then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject); },
  };
  return builder;
}

const item = { current_period_end: periodEnd, billing_thresholds: null, discounts: [], price: "price_monthly", quantity: 1 };
const subscription = {
  id: "sub_paid", metadata: { user_id: paidId, plan: "monthly" }, status: "active", cancel_at_period_end: false,
  cancel_at: null, items: { data: [item] }, discounts: [], pause_collection: null, pending_update: null,
  automatic_tax: { enabled: false }, billing_thresholds: null, application_fee_percent: null, on_behalf_of: null,
  transfer_data: null, schedule: null, start_date: nowSeconds - 86400, customer: "cus_fixture", trial_end: null,
};
const phase = {
  add_invoice_items: [], application_fee_percent: null, billing_cycle_anchor: null, billing_thresholds: null,
  collection_method: null, currency: "eur", default_payment_method: null, description: null, discounts: [],
  end_date: periodEnd, invoice_settings: null,
  items: [{ billing_thresholds: null, discounts: [], metadata: null, plan: "price_monthly", price: "price_monthly", quantity: 1 }],
  metadata: null, on_behalf_of: null, proration_behavior: "none", start_date: nowSeconds - 86400, transfer_data: null, trial_end: null,
};
const schedule = { id: "sched_fixture", status: "active", end_behavior: "release", phases: [phase] };
let checkoutParameters;
const stripe = {
  subscriptions: {
    async retrieve(id) { assert.equal(id, "sub_paid"); return subscription; },
    async list() { return { data: [subscription] }; },
    async update(_id, values) {
      if (values.trial_end === "now") {
        trialEndUpdates++;
        subscription.trial_end = nowSeconds;
        subscription.status = "active";
        Object.assign(subscription.metadata, values.metadata);
      } else Object.assign(subscription, values);
      return subscription;
    },
    async cancel() { subscription.status = "canceled"; return subscription; },
  },
  subscriptionSchedules: {
    async create() { subscription.schedule = schedule.id; return { ...schedule, phases: [phase] }; },
    async update(_id, values) { if (values.phases) schedule.phases = values.phases; if (values.end_behavior) schedule.end_behavior = values.end_behavior; return schedule; },
    async retrieve() { return schedule; },
    async release() { subscription.schedule = null; schedule.status = "released"; schedule.released_subscription = subscription.id; return schedule; },
  },
  checkout: { sessions: {
    async *list() {},
    async create(values) { checkoutParameters = values; return { url: "https://example.test/checkout" }; },
  } },
  webhooks: { constructEvent(raw) { return JSON.parse(raw); } },
};

const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({
    from: query,
    auth: { admin: { getUserById: async (id) => ({ data: { user: { id } }, error: null }) } },
  }) };
  if (request === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) };
  if (request === "@/lib/admin-access") return { isAdminUser: (authUser) => authUser.admin === true };
  if (request === "@/lib/stripe") return { getStripeClient: () => stripe, getStripePriceId: () => "price_monthly", getProfilePlanFromStripePlan: (plan) => ["monthly", "quarterly", "annual"].includes(plan) ? plan : "free" };
  return originalLoad.call(this, request, parent, isMain);
};
const giftRoute = require("../src/app/api/admin/users/[userId]/premium-gift/route.ts");
const checkoutRoute = require("../src/app/api/stripe/checkout/route.ts");
const manageRoute = require("../src/app/api/stripe/manage/route.ts");
const adminRoute = require("../src/app/api/admin/users/[userId]/route.ts");
const webhookRoute = require("../src/app/api/stripe/webhook/route.ts");
const premiumAccess = require("../src/lib/premium-access-server.ts");
Module._load = originalLoad;

const request = (body) => new Request("http://localhost/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const context = (userId) => ({ params: Promise.resolve({ userId }) });

async function main() {
  user = { id: adminId, email: "admin@example.test", admin: true };
  const auditCountBeforeAssignment = tables.audit_events.length;
  assert.equal((await adminRoute.PATCH(request({ subscriptionPlan: "monthly" }), context(assignedId))).status, 200);
  const assignedProfile = tables.profiles.find((row) => row.user_id === assignedId);
  assert.equal(assignedProfile.subscription_plan, "monthly");
  assert.equal(assignedProfile.subscription_status, "active");
  assert.equal(assignedProfile.subscription_auto_renew, true);
  assert.ok(Date.parse(assignedProfile.subscription_renews_at) > Date.now());
  assert.equal(tables.audit_events.length, auditCountBeforeAssignment + 1);
  const auditCountBeforeMissingProfile = tables.audit_events.length;
  const missingProfileResponse = await adminRoute.PATCH(request({ subscriptionPlan: "monthly" }), context(missingProfileId));
  assert.equal(missingProfileResponse.status, 404);
  assert.match((await missingProfileResponse.json()).error, /no tiene un perfil/);
  assert.equal(tables.audit_events.length, auditCountBeforeMissingProfile);

  user = { id: freeId, email: "free@example.test", admin: false };
  assert.equal((await giftRoute.POST(request({ months: 3 }), context(freeId))).status, 403);
  user = { id: adminId, email: "admin@example.test", admin: true };
  assert.equal((await giftRoute.POST(request({ months: 3 }), context(freeId))).status, 200);
  const freeGift = tables.premium_gifts.find((row) => row.user_id === freeId);
  assert.equal(freeGift.status, "active");
  assert.equal(await premiumAccess.getPremiumAccess(freeId), true);
  assert.equal((await adminRoute.PATCH(request({ subscriptionPlan: "monthly" }), context(freeId))).status, 409);

  user = { id: freeId, email: "free@example.test", admin: false };
  assert.equal((await checkoutRoute.POST(request({ plan: "monthly" }))).status, 200);
  assert.equal(checkoutParameters.subscription_data.trial_end, Date.parse(freeGift.ends_at) / 1000);

  user = { id: adminId, email: "admin@example.test", admin: true };
  subscription.discounts = [{ id: "discount_fixture" }];
  assert.equal((await giftRoute.POST(request({ months: 1 }), context(paidId))).status, 409);
  assert.equal(tables.premium_gifts.some((row) => row.user_id === paidId), false);
  subscription.discounts = [];
  failGiftSave = true;
  assert.equal((await giftRoute.POST(request({ months: 1 }), context(paidId))).status, 500);
  assert.equal(tables.premium_gifts.find((row) => row.user_id === paidId).status, "preparing");
  assert.equal((await giftRoute.POST(request({ months: 1 }), context(paidId))).status, 200);
  const paidGift = tables.premium_gifts.find((row) => row.user_id === paidId);
  assert.equal(paidGift.status, "active");
  assert.equal(paidGift.stripe_schedule_id, schedule.id);
  assert.equal(schedule.end_behavior, "release");
  assert.equal(schedule.phases[1].trial_end, Date.parse(paidGift.ends_at) / 1000);
  assert.equal((await giftRoute.POST(request({ months: 1 }), context(paidId))).status, 409);

  user = { id: paidId, email: "paid@example.test", admin: false };
  assert.equal((await manageRoute.POST(request({ action: "cancel" }))).status, 200);
  assert.equal(schedule.end_behavior, "cancel");
  assert.equal(paidGift.status, "active");
  assert.equal(tables.profiles[1].subscription_auto_renew, false);
  assert.equal((await manageRoute.POST(request({ action: "reactivate" }))).status, 200);
  assert.equal(schedule.end_behavior, "release");

  subscription.status = "trialing";
  subscription.trial_end = Date.parse(paidGift.ends_at) / 1000;
  const event = { id: "evt_trial", type: "customer.subscription.updated", data: { object: subscription } };
  const webhook = new Request("http://localhost/webhook", { method: "POST", headers: { "stripe-signature": "fixture" }, body: JSON.stringify(event) });
  assert.equal((await webhookRoute.POST(webhook)).status, 200);
  assert.equal(tables.profiles[1].subscription_status, "active");
  assert.equal(tables.profiles[1].subscription_renews_at, paidGift.ends_at);
  const duplicateWebhook = new Request("http://localhost/webhook", { method: "POST", headers: { "stripe-signature": "fixture" }, body: JSON.stringify(event) });
  assert.equal((await (await webhookRoute.POST(duplicateWebhook)).json()).duplicate, true);
  const retryEvent = { ...event, id: "evt_retry" };
  const retryWebhook = () => new Request("http://localhost/webhook", { method: "POST", headers: { "stripe-signature": "fixture" }, body: JSON.stringify(retryEvent) });
  tables.premium_gift_operation_locks.push({ user_id: paidId, token: "busy" });
  assert.equal((await webhookRoute.POST(retryWebhook())).status, 500);
  tables.premium_gift_operation_locks.pop();
  assert.equal((await webhookRoute.POST(retryWebhook())).status, 200);
  tables.profiles[1].stripe_subscription_id = "sub_newer";
  const staleEvent = { ...event, id: "evt_old" };
  const staleWebhook = new Request("http://localhost/webhook", { method: "POST", headers: { "stripe-signature": "fixture" }, body: JSON.stringify(staleEvent) });
  assert.equal((await webhookRoute.POST(staleWebhook)).status, 200);
  assert.equal(tables.profiles[1].stripe_subscription_id, "sub_newer");
  assert.equal(tables.premium_gift_operation_locks.length, 0);
  user = { id: adminId, email: "admin@example.test", admin: true };
  const remove = (userId, id) => giftRoute.DELETE(request({ giftId: id }), context(userId));
  assert.equal((await remove(freeId, freeGift.id)).status, 200);
  assert.equal(freeGift.status, "revoked");
  assert.equal(await premiumAccess.getPremiumAccess(freeId), false);
  assert.equal((await remove(freeId, freeGift.id)).status, 409);

  const resetPaid = () => {
    tables.profiles[1].stripe_subscription_id = subscription.id;
    Object.assign(subscription, { status: "active", trial_end: null, cancel_at_period_end: false, cancel_at: null, schedule: schedule.id });
    delete subscription.metadata.premium_gift_revoked;
    Object.assign(schedule, { status: "active", end_behavior: "release", released_subscription: null });
    Object.assign(paidGift, { status: "active", starts_at: new Date(periodEnd * 1000).toISOString(), ends_at: new Date((periodEnd + 86400 * 30) * 1000).toISOString() });
    schedule.phases = [{ ...phase }, { ...phase, start_date: periodEnd, end_date: periodEnd + 86400 * 30, trial_end: periodEnd + 86400 * 30 }];
  };
  resetPaid();
  user = { id: freeId, email: "free@example.test", admin: false };
  assert.equal((await remove(paidId, paidGift.id)).status, 403);
  user = { id: adminId, email: "admin@example.test", admin: true };
  assert.equal((await remove(paidId, paidGift.id)).status, 200);
  assert.equal(subscription.status, "active");
  assert.equal(subscription.items.data[0].current_period_end, periodEnd);
  assert.equal(paidGift.status, "revoked");

  resetPaid();
  schedule.end_behavior = "cancel";
  assert.equal((await remove(paidId, paidGift.id)).status, 200);
  assert.equal(subscription.cancel_at_period_end, true);

  resetPaid();
  paidGift.starts_at = new Date((nowSeconds - 86400) * 1000).toISOString();
  paidGift.ends_at = new Date((nowSeconds + 86400 * 10) * 1000).toISOString();
  schedule.phases[1] = { ...phase, start_date: nowSeconds - 86400, end_date: nowSeconds + 86400 * 10, trial_end: nowSeconds + 86400 * 10 };
  subscription.status = "trialing";
  subscription.trial_end = nowSeconds + 86400 * 10;
  failRevocationSave = true;
  assert.equal((await remove(paidId, paidGift.id)).status, 500);
  assert.equal(trialEndUpdates, 1);
  assert.equal(paidGift.status, "active");
  assert.equal((await remove(paidId, paidGift.id)).status, 200);
  assert.equal(trialEndUpdates, 1);
  assert.equal(paidGift.status, "revoked");

  resetPaid();
  paidGift.starts_at = new Date((nowSeconds - 86400) * 1000).toISOString();
  paidGift.ends_at = new Date((nowSeconds + 86400 * 10) * 1000).toISOString();
  schedule.phases[1] = { ...phase, start_date: nowSeconds - 86400, end_date: nowSeconds + 86400 * 10, trial_end: nowSeconds + 86400 * 10 };
  schedule.end_behavior = "cancel";
  subscription.status = "trialing";
  subscription.trial_end = nowSeconds + 86400 * 10;
  assert.equal((await remove(paidId, paidGift.id)).status, 200);
  assert.equal(subscription.status, "canceled");
  assert.equal(trialEndUpdates, 1);

  resetPaid();
  schedule.phases[1].trial_end--;
  assert.equal((await remove(paidId, paidGift.id)).status, 409);
  assert.equal(paidGift.status, "active");
  assert.equal(schedule.status, "active");

  resetPaid();
  paidGift.stripe_subscription_id = null;
  paidGift.stripe_schedule_id = null;
  paidGift.starts_at = new Date((nowSeconds - 86400) * 1000).toISOString();
  paidGift.ends_at = new Date((nowSeconds + 86400 * 10) * 1000).toISOString();
  subscription.schedule = null;
  subscription.status = "trialing";
  subscription.trial_end = nowSeconds + 86400 * 10;
  assert.equal((await remove(paidId, paidGift.id)).status, 200);
  assert.equal(trialEndUpdates, 2);

  paidGift.status = "active";
  subscription.status = "trialing";
  subscription.trial_end = nowSeconds + 86400 * 10;
  subscription.cancel_at_period_end = true;
  assert.equal((await remove(paidId, paidGift.id)).status, 200);
  assert.equal(subscription.status, "canceled");
  assert.equal(trialEndUpdates, 2);

  paidGift.status = "active";
  tables.profiles[1].stripe_subscription_id = subscription.id;
  subscription.status = "active";
  subscription.trial_end = null;
  delete subscription.metadata.premium_gift_revoked;
  assert.equal((await remove(paidId, paidGift.id)).status, 409);
  assert.equal(subscription.status, "active");
  console.log("Rutas: asignación manual, concesión, retirada, checkout, renovación y webhook comprobados con datos ficticios.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
