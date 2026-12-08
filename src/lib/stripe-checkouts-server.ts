import type Stripe from "stripe";

type Session = Pick<Stripe.Checkout.Session, "id" | "mode" | "client_reference_id" | "status" | "subscription">;
type CheckoutGateway = {
  checkout: {
    sessions: {
      list(params: Stripe.Checkout.SessionListParams): AsyncIterable<Session>;
      expire(id: string): Promise<Session>;
      retrieve(id: string): Promise<Session>;
    };
  };
  subscriptions: {
    retrieve(id: string): Promise<Pick<Stripe.Subscription, "status">>;
  };
};

export class StripeCheckoutInProgressError extends Error {
  constructor() {
    super("Hay una contratación reciente pendiente de sincronizar. Espera unos momentos y vuelve a intentarlo.");
  }
}

export async function closeOpenCheckouts(stripe: CheckoutGateway, userId: string, knownSubscriptionId: string | null) {
  const createdAfter = Math.floor(Date.now() / 1000) - 86460;
  for await (const session of stripe.checkout.sessions.list({ created: { gte: createdAfter }, limit: 100 })) {
    if (session.mode !== "subscription" || session.client_reference_id !== userId) continue;
    let current = session;
    if (current.status === "open") {
      try {
        current = await stripe.checkout.sessions.expire(current.id);
      } catch (error) {
        current = await stripe.checkout.sessions.retrieve(current.id);
        if (current.status !== "complete" && current.status !== "expired") throw error;
      }
    }
    if (current.status !== "complete") continue;
    const subscriptionId = typeof current.subscription === "string" ? current.subscription : current.subscription?.id;
    if (!subscriptionId) throw new StripeCheckoutInProgressError();
    if (subscriptionId === knownSubscriptionId) continue;
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    if (!["canceled", "incomplete_expired"].includes(subscription.status)) throw new StripeCheckoutInProgressError();
  }
}
