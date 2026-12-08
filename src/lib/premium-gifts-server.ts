import { type PremiumGift } from "@/features/subscription/gifts";
import { createAdminClient } from "@/lib/supabase/admin";

export function premiumGiftsEnabled() {
  return process.env.NODE_ENV === "development" &&
    process.env.PREMIUM_GIFTS_ENABLED === "true" &&
    Boolean(process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_"));
}

export class PremiumGiftOperationBusyError extends Error {
  constructor() {
    super("Hay una operación de suscripción en curso. Inténtalo de nuevo; si el problema continúa, contacta con soporte.");
  }
}

export async function withPremiumGiftOperationLock<T>(userId: string, operation: () => Promise<T>, userDeleted?: () => boolean): Promise<T> {
  if (!premiumGiftsEnabled()) return operation();
  const db = createAdminClient();
  const { data: lock, error } = await db.from("premium_gift_operation_locks")
    .insert({ user_id: userId }).select("token").single();
  if (error?.code === "23505") throw new PremiumGiftOperationBusyError();
  if (error) throw error;
  try {
    return await operation();
  } finally {
    const { data: released, error: unlockError } = await db.from("premium_gift_operation_locks")
      .delete().eq("user_id", userId).eq("token", lock.token).select("token").maybeSingle();
    if (unlockError) throw unlockError;
    if (!released && !userDeleted?.()) throw new Error("No se pudo confirmar la liberación del bloqueo de suscripción.");
  }
}

export async function getCurrentPremiumGift(userId: string): Promise<PremiumGift | null> {
  if (!premiumGiftsEnabled()) return null;
  const { data, error } = await createAdminClient().from("premium_gifts")
    .select("starts_at, ends_at")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw error;
  return data ? { startsAt: data.starts_at, endsAt: data.ends_at, revokedAt: null } : null;
}
