import assert from "node:assert/strict";

import { closeOpenCheckouts, StripeCheckoutInProgressError } from "../src/lib/stripe-checkouts-server";

const own = { id: "own", mode: "subscription", client_reference_id: "user", status: "open", subscription: null } as const;
const other = { ...own, id: "other", client_reference_id: "other-user" } as const;
const complete = { ...own, id: "complete", status: "complete", subscription: "sub_new" } as const;

async function main() {
  const expired: string[] = [];
  const gateway = {
    checkout: { sessions: {
      async *list() { yield own; yield other; },
      async expire(id: string) { expired.push(id); return { ...own, id, status: "expired" as const }; },
      async retrieve() { return own; },
    } },
    subscriptions: { async retrieve() { return { status: "active" as const }; } },
  };
  await closeOpenCheckouts(gateway, "user", null);
  assert.deepEqual(expired, ["own"]);

  const pendingGateway = {
    ...gateway,
    checkout: { sessions: { ...gateway.checkout.sessions, async *list() { yield complete; } } },
  };
  await assert.rejects(() => closeOpenCheckouts(pendingGateway, "user", null), StripeCheckoutInProgressError);
  await closeOpenCheckouts(pendingGateway, "user", "sub_new");

  const racingGateway = {
    ...gateway,
    checkout: { sessions: {
      async *list() { yield own; },
      async expire(): Promise<typeof complete> { throw new Error("Checkout already completed"); },
      async retrieve() { return complete; },
    } },
  };
  await assert.rejects(() => closeOpenCheckouts(racingGateway, "user", null), StripeCheckoutInProgressError);
  console.log("Contrataciones: sesiones abiertas y pagos pendientes comprobados.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
