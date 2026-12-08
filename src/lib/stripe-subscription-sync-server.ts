import type Stripe from "stripe";

import { createAdminClient } from "@/lib/supabase/admin";
import { getProfilePlanFromStripePlan } from "@/lib/stripe";
import { premiumGiftsEnabled } from "@/lib/premium-gifts-server";

export async function syncSubscription(subscription: Stripe.Subscription, userId: string, stripe: Stripe, deleted: boolean, checkout = false) {
  const db = createAdminClient();
  const { data: profile, error: profileError } = await db.from("profiles").select("stripe_subscription_id")
    .eq("user_id", userId).maybeSingle();
  if (profileError) throw profileError;
  if (!profile) {
    if (subscription.status === "canceled" || subscription.status === "incomplete_expired") {
      const { data: authUser, error: authError } = await db.auth.admin.getUserById(userId);
      if (!authUser.user && authError?.status === 404) return;
      if (authError) throw authError;
    }
    throw new Error("No existe el perfil de la suscripción.");
  }
  if (profile.stripe_subscription_id && profile.stripe_subscription_id !== subscription.id) {
    if (!checkout) return;
    const previous = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
    if (!["canceled", "incomplete_expired"].includes(previous.status)) {
      throw new Error("Existe otra suscripción que necesita revisión antes de sincronizar el checkout.");
    }
  }
  const status = subscription.status;
  const ended = deleted || status === "canceled";
  const active = !ended && (status === "active" || status === "trialing");
  const plan = getProfilePlanFromStripePlan(subscription.metadata.plan ?? "free");
  if (!ended && plan === "free") throw new Error("La suscripción no indica un plan válido.");
  let autoRenew = active && !subscription.cancel_at_period_end && subscription.cancel_at === null;
  const scheduleId = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
  if (premiumGiftsEnabled() && scheduleId && autoRenew) {
    const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
    autoRenew = schedule.end_behavior !== "cancel";
  }
  const periodEnd = status === "trialing" && subscription.trial_end
    ? subscription.trial_end
    : subscription.items.data[0]?.current_period_end;
  const update = db.from("profiles").update({
    subscription_plan: ended ? "free" : plan,
    subscription_status: ended ? "cancelled" : active ? "active" : "paused",
    subscription_started_at: new Date(subscription.start_date * 1000).toISOString(),
    subscription_renews_at: typeof periodEnd === "number" ? new Date(periodEnd * 1000).toISOString() : null,
    subscription_auto_renew: autoRenew,
    stripe_customer_id: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
    stripe_subscription_id: ended ? null : subscription.id,
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);
  const { data: saved, error } = await (profile.stripe_subscription_id
    ? update.eq("stripe_subscription_id", profile.stripe_subscription_id)
    : update.is("stripe_subscription_id", null)).select("user_id").maybeSingle();
  if (error) throw error;
  if (!saved) throw new Error("La suscripción cambió durante la sincronización; Stripe debe reintentar el evento.");
}
