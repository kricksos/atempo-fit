import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/stripe";
import { PremiumGiftOperationBusyError, premiumGiftsEnabled, withPremiumGiftOperationLock } from "@/lib/premium-gifts-server";
import { GiftScheduleError, setGiftRenewal } from "@/features/subscription/gift-renewal";

type ManageAction = "cancel" | "reactivate";

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();

  if (!auth.user?.email) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const userId = auth.user.id;

  const body = (await request.json().catch(() => null)) as { action?: ManageAction } | null;
  if (body?.action !== "cancel" && body?.action !== "reactivate") {
    return NextResponse.json({ error: "Invalid subscription action." }, { status: 400 });
  }
  const action = body.action;

  try {
    return await withPremiumGiftOperationLock(auth.user.id, async () => {
    const stripe = getStripeClient();
    const db = createAdminClient();
    if (premiumGiftsEnabled()) {
      const { data: currentAuth, error: currentAuthError } = await db.auth.admin.getUserById(userId);
      if (currentAuthError) throw currentAuthError;
      if (!currentAuth.user || (currentAuth.user.banned_until && Date.parse(currentAuth.user.banned_until) > Date.now())) {
        return NextResponse.json({ error: "No se puede gestionar la suscripción con esta cuenta." }, { status: 403 });
      }
    }
    const { data: profile } = await db.from("profiles").select("subscription_renews_at, stripe_customer_id, stripe_subscription_id").eq("user_id", auth.user.id).maybeSingle();
    let subscription: Awaited<ReturnType<typeof stripe.subscriptions.list>>["data"][number] | undefined;

    if (profile?.stripe_subscription_id) {
      const candidate = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
      if (["active", "trialing"].includes(candidate.status)) subscription = candidate;
    } else {
      const customers = await stripe.customers.list({ email: auth.user.email, limit: 10 });
      for (const customer of customers.data) {
        const subscriptions = await stripe.subscriptions.list({ customer: customer.id, status: "all", limit: 10 });
        subscription = subscriptions.data.find((item) => item.metadata.user_id === auth.user?.id && ["active", "trialing"].includes(item.status));
        if (subscription) break;
      }
    }

    if (!subscription) {
      return NextResponse.json({ error: "No active subscription found." }, { status: 404 });
    }

    let autoRenew: boolean;
    let renewsAt: string | null;
    const giftResult = premiumGiftsEnabled()
      ? await db.from("premium_gifts").select("stripe_schedule_id, stripe_subscription_id, ends_at, status")
        .eq("user_id", auth.user.id).in("status", ["preparing", "active"]).maybeSingle()
      : { data: null, error: null };
    if (giftResult.error) throw giftResult.error;
    const gift = giftResult.data;
    if (gift?.status === "preparing" && gift.stripe_subscription_id === subscription.id) {
      return NextResponse.json({ error: "Estamos preparando tu regalo. Vuelve a intentar el cambio de renovación en unos momentos." }, { status: 409 });
    }
    const scheduleId = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
    if (gift?.stripe_schedule_id && gift.stripe_subscription_id === subscription.id && Date.parse(gift.ends_at) > Date.now()) {
      autoRenew = await setGiftRenewal(stripe.subscriptionSchedules, scheduleId, gift.stripe_schedule_id, action);
      renewsAt = gift.ends_at;
    } else {
      const updated = await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: action === "cancel" });
      const currentPeriodEnd = updated.status === "trialing" && updated.trial_end
        ? updated.trial_end
        : updated.items.data[0]?.current_period_end;
      renewsAt = typeof currentPeriodEnd === "number"
        ? new Date(currentPeriodEnd * 1000).toISOString()
        : profile?.subscription_renews_at ?? null;
      autoRenew = !updated.cancel_at_period_end;
    }

    try {
      const { data: savedProfile, error: saveError } = await db.from("profiles").update({
        subscription_auto_renew: autoRenew,
        subscription_renews_at: renewsAt,
        updated_at: new Date().toISOString(),
      }).eq("user_id", auth.user.id).select("user_id").maybeSingle();
      if (saveError || !savedProfile) throw new Error(saveError?.message ?? "Profile not found");
    } catch (error) {
      console.error("Unable to sync subscription renewal after Stripe update", error);
      return NextResponse.json({ error: "Stripe ha aplicado el cambio, pero no se ha podido sincronizar. Comprueba tu suscripción antes de reintentar." }, { status: 502 });
    }

    return NextResponse.json({
      ok: true,
      renewsAt,
      autoRenew,
    });
    });
  } catch (error) {
    if (error instanceof PremiumGiftOperationBusyError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof GiftScheduleError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Unable to manage Stripe subscription", error);
    return NextResponse.json({ error: "Unable to update the subscription." }, { status: 500 });
  }
}