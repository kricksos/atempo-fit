import { hasPaidAccess, type SubscriptionPlan, type SubscriptionStatus } from "./plans";

export type PremiumGift = {
  startsAt: string;
  endsAt: string;
  revokedAt: string | null;
};

export type PremiumGiftState = "pending" | "active" | "expired" | "revoked";

function validTimestamp(value: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new Error("La fecha del regalo no es válida.");
  return timestamp;
}

export function giftEndDate(start: string, months: number) {
  if (!Number.isInteger(months) || months < 1 || months > 12) {
    throw new Error("La duración del regalo debe estar entre 1 y 12 meses.");
  }
  const date = new Date(validTimestamp(start));
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString();
}

export function giftState(gift: PremiumGift, now: number): PremiumGiftState {
  if (!Number.isFinite(now)) throw new Error("La fecha actual no es válida.");
  const start = validTimestamp(gift.startsAt);
  const end = validTimestamp(gift.endsAt);
  if (end <= start) throw new Error("La fecha final del regalo debe ser posterior al inicio.");
  if (gift.revokedAt !== null) {
    validTimestamp(gift.revokedAt);
    return "revoked";
  }
  if (now < start) return "pending";
  return now < end ? "active" : "expired";
}

export function hasGiftAccess(gift: PremiumGift | null, now: number) {
  return gift !== null && giftState(gift, now) === "active";
}

export function hasPremiumAccess(
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
  renewsAt: string | null,
  gift: PremiumGift | null,
  now: number,
  autoRenew?: boolean,
) {
  const giftAccess = hasGiftAccess(gift, now);
  return hasPaidAccess(plan, status, renewsAt, now, autoRenew) || giftAccess;
}
