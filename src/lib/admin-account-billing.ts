import type Stripe from "stripe";

type Checkout = Pick<Stripe.Checkout.Session, "id" | "mode" | "client_reference_id" | "metadata" | "status" | "subscription">;
type Subscription = Pick<Stripe.Subscription, "id" | "status" | "metadata" | "customer" | "schedule">;
type Schedule = Pick<Stripe.SubscriptionSchedule, "id" | "status" | "subscription" | "customer">;

type BillingGateway = {
  checkout: { sessions: {
    list(params: Stripe.Checkout.SessionListParams): AsyncIterable<Checkout>;
    expire(id: string): Promise<Checkout>;
    retrieve(id: string): Promise<Checkout>;
  } };
  subscriptions: {
    list(params: Stripe.SubscriptionListParams): AsyncIterable<Subscription>;
    retrieve(id: string): Promise<Subscription>;
    cancel(id: string, params: Stripe.SubscriptionCancelParams): Promise<Subscription>;
  };
  subscriptionSchedules: {
    list(params: Stripe.SubscriptionScheduleListParams): AsyncIterable<Schedule>;
    retrieve(id: string): Promise<Schedule>;
    cancel(id: string, params: Stripe.SubscriptionScheduleCancelParams): Promise<Schedule>;
  };
};

const ended = (status: string) => status === "canceled" || status === "incomplete_expired";
const objectId = (value: string | { id: string } | null) => typeof value === "string" ? value : value?.id ?? null;

export async function cancelAccountSubscriptions(
  stripe: BillingGateway,
  userId: string,
  customerId: string | null,
  subscriptionIds: Array<string | null>,
  giftScheduleId: string | null,
) {
  const ids = new Set(subscriptionIds.filter((id): id is string => Boolean(id)));
  for await (let session of stripe.checkout.sessions.list({ limit: 100 })) {
    const reference = session.client_reference_id;
    const metadataUser = session.metadata?.user_id;
    if (session.mode !== "subscription" || (reference !== userId && metadataUser !== userId)) continue;
    if ((reference && reference !== userId) || (metadataUser && metadataUser !== userId)) {
      throw new Error("Una contratación de Stripe tiene datos contradictorios.");
    }
    if (session.status === "open") {
      try {
        session = await stripe.checkout.sessions.expire(session.id);
      } catch (error) {
        session = await stripe.checkout.sessions.retrieve(session.id);
        if (session.status !== "complete" && session.status !== "expired") throw error;
      }
    }
    if (session.status === "complete") {
      const id = objectId(session.subscription);
      if (!id) throw new Error("Hay una contratación pendiente de confirmar en Stripe.");
      ids.add(id);
    }
  }

  if (customerId) {
    for await (const subscription of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })) {
      if (subscription.metadata.user_id !== userId) {
        if (!ended(subscription.status)) throw new Error("El cliente de Stripe tiene una suscripción que necesita revisión.");
        continue;
      }
      ids.add(subscription.id);
    }
  }

  const subscriptions: Subscription[] = [];
  const schedules = new Map<string, Schedule>();
  const customers = new Set(customerId ? [customerId] : []);
  for (const id of ids) {
    const subscription = await stripe.subscriptions.retrieve(id);
    if (subscription.metadata.user_id !== userId) throw new Error("Una suscripción no corresponde a esta cuenta.");
    subscriptions.push(subscription);
    const subscriptionCustomer = objectId(subscription.customer);
    if (subscriptionCustomer) customers.add(subscriptionCustomer);
    const scheduleId = objectId(subscription.schedule);
    if (scheduleId) {
      const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
      if (objectId(schedule.subscription) !== subscription.id || objectId(schedule.customer) !== objectId(subscription.customer)) {
        throw new Error("Un calendario de suscripción necesita revisión.");
      }
      if (ended(subscription.status) && ["canceled", "completed", "released"].includes(schedule.status)) continue;
      schedules.set(schedule.id, schedule);
    }
  }
  if (giftScheduleId && !schedules.has(giftScheduleId)) {
    const schedule = await stripe.subscriptionSchedules.retrieve(giftScheduleId);
    if (schedule.status === "active" || schedule.status === "not_started") {
      throw new Error("El calendario del regalo necesita revisión antes de eliminar la cuenta.");
    }
  }
  for (const customer of customers) {
    for await (const schedule of stripe.subscriptionSchedules.list({ customer, limit: 100 })) {
      if ((schedule.status === "active" || schedule.status === "not_started") && !schedules.has(schedule.id)) {
        throw new Error("El cliente tiene un calendario de Stripe que necesita revisión.");
      }
    }
  }

  for (const schedule of schedules.values()) {
    if (schedule.status !== "active") throw new Error("El calendario de Stripe ha cambiado.");
    await stripe.subscriptionSchedules.cancel(schedule.id, { invoice_now: false, prorate: false });
  }
  for (const subscription of subscriptions) {
    const latest = await stripe.subscriptions.retrieve(subscription.id);
    if (!ended(latest.status)) {
      if (objectId(latest.schedule)) throw new Error("La suscripción sigue vinculada a un calendario.");
      await stripe.subscriptions.cancel(subscription.id, { invoice_now: false, prorate: false });
    }
    const confirmed = await stripe.subscriptions.retrieve(subscription.id);
    if (!ended(confirmed.status)) throw new Error("Stripe no ha confirmado la cancelación.");
  }
}
