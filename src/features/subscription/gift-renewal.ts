import type Stripe from "stripe";

type ScheduleGateway = {
  retrieve(id: string): Promise<Pick<Stripe.SubscriptionSchedule, "status">>;
  update(id: string, params: Stripe.SubscriptionScheduleUpdateParams): Promise<Pick<Stripe.SubscriptionSchedule, "end_behavior">>;
};

export class GiftScheduleError extends Error {}

export async function setGiftRenewal(
  schedules: ScheduleGateway,
  actualScheduleId: string | undefined,
  expectedScheduleId: string,
  action: "cancel" | "reactivate",
) {
  if (actualScheduleId !== expectedScheduleId) {
    throw new GiftScheduleError("La programación del regalo ha cambiado. Contacta con soporte antes de modificar la renovación.");
  }
  const schedule = await schedules.retrieve(expectedScheduleId);
  if (schedule.status !== "active") {
    throw new GiftScheduleError("La programación del regalo no está activa. Contacta con soporte.");
  }
  const endBehavior = action === "cancel" ? "cancel" : "release";
  const updated = await schedules.update(expectedScheduleId, { end_behavior: endBehavior });
  if (updated.end_behavior !== endBehavior) {
    throw new GiftScheduleError("Stripe no ha confirmado el cambio. Revisa la suscripción antes de reintentar.");
  }
  return endBehavior === "release";
}
