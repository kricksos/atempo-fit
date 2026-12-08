import assert from "node:assert/strict";

import { giftEndDate, giftState, hasGiftAccess, hasPremiumAccess, type PremiumGift } from "../src/features/subscription/gifts";
import { buildGiftSchedule } from "../src/features/subscription/gift-schedule";
import type Stripe from "stripe";

const gift: PremiumGift = {
  startsAt: "2028-01-31T12:30:00.000Z",
  endsAt: "2028-02-29T12:30:00.000Z",
  revokedAt: null,
};

assert.equal(giftEndDate(gift.startsAt, 1), gift.endsAt);
assert.equal(giftEndDate("2027-01-31T12:30:00.000Z", 1), "2027-02-28T12:30:00.000Z");
assert.equal(giftEndDate(gift.startsAt, 3), "2028-04-30T12:30:00.000Z");
assert.throws(() => giftEndDate(gift.startsAt, 0));
assert.throws(() => giftEndDate("no es una fecha", 1));

const start = Date.parse(gift.startsAt);
const end = Date.parse(gift.endsAt);
assert.equal(giftState(gift, start - 1), "pending");
assert.equal(giftState(gift, start), "active");
assert.equal(hasGiftAccess(gift, end - 1), true);
assert.equal(hasGiftAccess(gift, end), false);
assert.equal(giftState(gift, end), "expired");
assert.equal(giftState({ ...gift, revokedAt: gift.startsAt }, start), "revoked");
assert.throws(() => giftState({ ...gift, endsAt: gift.startsAt }, start));
assert.equal(hasPremiumAccess("free", "pending", null, gift, start), true);
assert.equal(hasPremiumAccess("free", "pending", null, gift, end), false);
assert.equal(hasPremiumAccess("monthly", "active", null, gift, end), true);
assert.equal(hasPremiumAccess("monthly", "active", null, null, end, false), true);
assert.equal(hasPremiumAccess("monthly", "active", null, { ...gift, revokedAt: gift.startsAt }, start), true);
assert.equal(hasPremiumAccess("monthly", "active", gift.endsAt, gift, end - 1, false), true);
assert.equal(hasPremiumAccess("monthly", "active", gift.endsAt, gift, end, false), false);

const phase = {
  add_invoice_items: [],
  application_fee_percent: null,
  billing_cycle_anchor: null,
  billing_thresholds: null,
  collection_method: null,
  currency: "eur",
  default_payment_method: null,
  description: null,
  discounts: [],
  end_date: start / 1000,
  invoice_settings: null,
  items: [{ billing_thresholds: null, discounts: [], metadata: null, plan: "price_test", price: "price_test", quantity: 1 }],
  metadata: null,
  on_behalf_of: null,
  proration_behavior: "none",
  start_date: start / 1000 - 86400,
  transfer_data: null,
  trial_end: null,
} satisfies Stripe.SubscriptionSchedule.Phase;
const schedule = buildGiftSchedule(phase, start / 1000, end / 1000);
assert.equal(schedule.end_behavior, "release");
assert.equal(schedule.phases?.length, 2);
assert.equal(schedule.phases?.[0].end_date, start / 1000);
assert.equal(schedule.phases?.[1].trial_end, end / 1000);
assert.equal(schedule.phases?.[1].end_date, end / 1000);
assert.equal(schedule.phases?.[1].items[0].price, "price_test");
assert.throws(() => buildGiftSchedule({ ...phase, trial_end: start / 1000 }, start / 1000, end / 1000));
assert.throws(() => buildGiftSchedule(phase, start / 1000 + 1, end / 1000));

console.log("Regalos Premium: duración, activación, caducidad y revocación comprobadas.");
