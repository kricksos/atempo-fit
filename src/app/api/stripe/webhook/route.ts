import { NextResponse } from "next/server";
import Stripe from "stripe";

import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe";
import { withPremiumGiftOperationLock } from "@/lib/premium-gifts-server";
import { syncSubscription } from "@/lib/stripe-subscription-sync-server";

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

export async function POST(request: Request) {
  if (!webhookSecret) {
    return NextResponse.json({ error: "Stripe webhook secret is not configured." }, { status: 500 });
  }

  const stripe = getStripeClient();
  const rawBody = await request.text();

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error("Invalid Stripe event signature", error);
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: existingEvent, error: eventLookupError } = await db.from("stripe_webhook_events").select("processed").eq("id", event.id).maybeSingle();
  if (eventLookupError) return NextResponse.json({ error: "Unable to inspect webhook event." }, { status: 500 });
  if (existingEvent?.processed) return NextResponse.json({ ok: true, duplicate: true });
  if (!existingEvent) {
    const { error: eventInsertError } = await db.from("stripe_webhook_events").insert({ id: event.id, event_type: event.type });
    if (eventInsertError && eventInsertError.code !== "23505") return NextResponse.json({ error: "Unable to register webhook event." }, { status: 500 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.user_id;
    const plan = session.metadata?.plan;

    if (!userId || !plan) {
      return NextResponse.json({ ok: true });
    }

    const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (!subscriptionId) return NextResponse.json({ error: "Stripe no ha proporcionado la suscripción." }, { status: 500 });
    try {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      if (subscription.metadata.user_id !== userId || subscription.metadata.plan !== plan) {
        throw new Error("Los datos de la suscripción no coinciden con la sesión.");
      }
      const { data: target, error: targetError } = await db.auth.admin.getUserById(userId);
      const deletedUser = !target.user && targetError?.status === 404;
      if (targetError && !deletedUser) throw targetError;
      if (!deletedUser || !["canceled", "incomplete_expired"].includes(subscription.status)) {
        await withPremiumGiftOperationLock(userId, async () => {
          const current = await stripe.subscriptions.retrieve(subscriptionId);
          if (current.metadata.user_id !== userId || current.metadata.plan !== plan) {
            throw new Error("Los datos de la suscripción no coinciden con la sesión.");
          }
          await syncSubscription(current, userId, stripe, false, true);
        });
      }
    } catch (error) {
      console.error("Unable to update user subscription from Stripe webhook", error);
      return NextResponse.json({ ok: false }, { status: 500 });
    }
  }

  if (event.type === "customer.subscription.deleted" || event.type === "customer.subscription.updated") {
    const subscription = event.data.object as Stripe.Subscription;
    const userId = typeof subscription.metadata?.user_id === "string" ? subscription.metadata.user_id : null;

    if (!userId) {
      return NextResponse.json({ ok: true });
    }

    try {
      const latest = await stripe.subscriptions.retrieve(subscription.id);
      if (latest.metadata.user_id !== userId) throw new Error("La suscripción no corresponde al usuario del evento.");
      const { data: target, error: targetError } = await db.auth.admin.getUserById(userId);
      const deletedUser = !target.user && targetError?.status === 404;
      if (targetError && !deletedUser) throw targetError;
      if (!deletedUser || !["canceled", "incomplete_expired"].includes(latest.status)) {
        await withPremiumGiftOperationLock(userId, async () => {
          const current = await stripe.subscriptions.retrieve(subscription.id);
          if (current.metadata.user_id !== userId) throw new Error("La suscripción no corresponde al usuario del evento.");
          await syncSubscription(current, userId, stripe, current.status === "canceled");
        });
      }
    } catch (error) {
      console.error("Unable to sync subscription update from Stripe webhook", error);
      return NextResponse.json({ ok: false }, { status: 500 });
    }
  }

  const { error: eventProcessedError } = await db.from("stripe_webhook_events").update({ processed: true, processed_at: new Date().toISOString() }).eq("id", event.id);
  if (eventProcessedError) return NextResponse.json({ error: "Unable to mark webhook event as processed." }, { status: 500 });

  return NextResponse.json({ ok: true });
}
