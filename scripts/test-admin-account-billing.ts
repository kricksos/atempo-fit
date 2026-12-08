import assert from "node:assert/strict";
import type Stripe from "stripe";

import { cancelAccountSubscriptions } from "../src/lib/admin-account-billing";

type Checkout = Pick<Stripe.Checkout.Session, "id" | "mode" | "client_reference_id" | "metadata" | "status" | "subscription">;
type Subscription = Pick<Stripe.Subscription, "id" | "status" | "metadata" | "customer" | "schedule">;
type Schedule = Pick<Stripe.SubscriptionSchedule, "id" | "status" | "subscription" | "customer">;

function fakeGateway() {
  const sessions = new Map<string, Checkout>();
  const subscriptions = new Map<string, Subscription>();
  const schedules = new Map<string, Schedule>();
  const calls: string[] = [];
  const get = <T>(map: Map<string, T>, id: string): T => {
    const value = map.get(id);
    if (!value) throw new Error(`Not found: ${id}`);
    return value;
  };
  const gateway: Parameters<typeof cancelAccountSubscriptions>[0] = {
    checkout: { sessions: {
      async *list() { yield* sessions.values(); },
      async expire(id) { const result = { ...get(sessions, id), status: "expired" as const }; sessions.set(id, result); calls.push(`expire:${id}`); return result; },
      async retrieve(id) { return get(sessions, id); },
    } },
    subscriptions: {
      async *list(params) { for (const subscription of subscriptions.values()) if (subscription.customer === params.customer) yield subscription; },
      async retrieve(id) { return get(subscriptions, id); },
      async cancel(id, params) {
        assert.deepEqual(params, { invoice_now: false, prorate: false });
        const result = { ...get(subscriptions, id), status: "canceled" as const, schedule: null };
        subscriptions.set(id, result); calls.push(`cancel:${id}`); return result;
      },
    },
    subscriptionSchedules: {
      async *list(params) { for (const schedule of schedules.values()) if (schedule.customer === params.customer) yield schedule; },
      async retrieve(id) { return get(schedules, id); },
      async cancel(id, params) {
        assert.deepEqual(params, { invoice_now: false, prorate: false });
        const schedule = get(schedules, id);
        const subId = typeof schedule.subscription === "string" ? schedule.subscription : schedule.subscription?.id;
        if (subId) subscriptions.set(subId, { ...get(subscriptions, subId), status: "canceled", schedule: null });
        const result = { ...schedule, status: "canceled" as const };
        schedules.set(id, result); calls.push(`schedule:${id}`); return result;
      },
    },
  };
  return { gateway, sessions, subscriptions, schedules, calls };
}

const subscription = (id: string, userId = "user"): Subscription => ({
  id, status: "active", metadata: { user_id: userId }, customer: "customer", schedule: null,
});
const checkout = (id: string, status: Checkout["status"], sub: string | null): Checkout => ({
  id, status, mode: "subscription", client_reference_id: "user", metadata: { user_id: "user" }, subscription: sub,
});

async function main() {
  const normal = fakeGateway();
  normal.sessions.set("open", checkout("open", "open", null));
  normal.sessions.set("old", checkout("old", "complete", "sub-old"));
  normal.subscriptions.set("sub-old", subscription("sub-old"));
  normal.subscriptions.set("sub-current", subscription("sub-current"));
  await cancelAccountSubscriptions(normal.gateway, "user", "customer", ["sub-current"], null);
  assert.deepEqual(normal.calls.sort(), ["cancel:sub-current", "cancel:sub-old", "expire:open"]);
  await cancelAccountSubscriptions(normal.gateway, "user", "customer", ["sub-current"], null);

  const gift = fakeGateway();
  gift.subscriptions.set("sub", { ...subscription("sub"), schedule: "schedule" });
  gift.schedules.set("schedule", { id: "schedule", status: "active", subscription: "sub", customer: "customer" });
  await cancelAccountSubscriptions(gift.gateway, "user", "customer", ["sub"], "schedule");
  assert.deepEqual(gift.calls, ["schedule:schedule"]);

  const mismatch = fakeGateway();
  mismatch.subscriptions.set("other", subscription("other", "other-user"));
  await assert.rejects(() => cancelAccountSubscriptions(mismatch.gateway, "user", "customer", [], null), /necesita revisión/);
  assert.deepEqual(mismatch.calls, []);

  const incomplete = fakeGateway();
  incomplete.sessions.set("pending", checkout("pending", "complete", null));
  await assert.rejects(() => cancelAccountSubscriptions(incomplete.gateway, "user", null, [], null), /pendiente/);
  assert.deepEqual(incomplete.calls, []);

  const future = fakeGateway();
  future.schedules.set("future", { id: "future", status: "not_started", subscription: null, customer: "customer" });
  await assert.rejects(() => cancelAccountSubscriptions(future.gateway, "user", "customer", [], null), /calendario/);
  assert.deepEqual(future.calls, []);

  const historical = fakeGateway();
  historical.subscriptions.set("old", { ...subscription("old"), status: "canceled", schedule: "old-schedule" });
  historical.schedules.set("old-schedule", { id: "old-schedule", status: "canceled", subscription: "old", customer: "customer" });
  historical.subscriptions.set("current", subscription("current"));
  await cancelAccountSubscriptions(historical.gateway, "user", "customer", ["current"], null);
  assert.deepEqual(historical.calls, ["cancel:current"]);

  const failed = fakeGateway();
  failed.subscriptions.set("sub", subscription("sub"));
  failed.gateway.subscriptions.cancel = async () => { throw new Error("Stripe no disponible"); };
  await assert.rejects(() => cancelAccountSubscriptions(failed.gateway, "user", "customer", ["sub"], null), /Stripe no disponible/);
  assert.equal(failed.subscriptions.get("sub")?.status, "active");
  console.log("Eliminación: contrataciones, suscripciones, regalos y conflictos comprobados.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
