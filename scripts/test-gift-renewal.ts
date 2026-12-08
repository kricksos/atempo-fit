import assert from "node:assert/strict";

import { GiftScheduleError, setGiftRenewal } from "../src/features/subscription/gift-renewal";

async function main() {
  const changes: string[] = [];
  const schedules = {
    async retrieve() { return { status: "active" as const }; },
    async update(_id: string, params: { end_behavior?: string }) {
      changes.push(params.end_behavior ?? "");
      return { end_behavior: params.end_behavior ?? "none" };
    },
  };
  assert.equal(await setGiftRenewal(schedules, "schedule", "schedule", "cancel"), false);
  assert.equal(await setGiftRenewal(schedules, "schedule", "schedule", "reactivate"), true);
  assert.deepEqual(changes, ["cancel", "release"]);
  await assert.rejects(() => setGiftRenewal(schedules, "other", "schedule", "cancel"), GiftScheduleError);
  const inactive = { ...schedules, async retrieve() { return { status: "canceled" as const }; } };
  await assert.rejects(() => setGiftRenewal(inactive, "schedule", "schedule", "cancel"), GiftScheduleError);
  assert.deepEqual(changes, ["cancel", "release"]);
  console.log("Renovación de regalos: cancelación y reactivación comprobadas.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
