import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeClient, getStripePriceId } from "@/lib/stripe";
import { getCurrentPremiumGift, PremiumGiftOperationBusyError, premiumGiftsEnabled, withPremiumGiftOperationLock } from "@/lib/premium-gifts-server";
import { closeOpenCheckouts, StripeCheckoutInProgressError } from "@/lib/stripe-checkouts-server";
import { hasGiftAccess } from "@/features/subscription/gifts";
import { hasPaidAccess, normalizeSubscriptionPlan, normalizeSubscriptionStatus } from "@/features/subscription/plans";

const bodySchema = z.object({
  plan: z.enum(["monthly", "quarterly", "annual"]),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
});

export async function POST(request: Request) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();

  if (!auth.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subscription request." }, { status: 400 });
  }

  const user = auth.user;
  try {
    return await withPremiumGiftOperationLock(user.id, async () => {
    const db = createAdminClient();
    if (premiumGiftsEnabled()) {
      const { data: currentAuth, error: currentAuthError } = await db.auth.admin.getUserById(user.id);
      if (currentAuthError) throw currentAuthError;
      if (!currentAuth.user || (currentAuth.user.banned_until && Date.parse(currentAuth.user.banned_until) > Date.now())) {
        return NextResponse.json({ error: "No se puede contratar con esta cuenta." }, { status: 403 });
      }
    }
    const { data: profile, error: profileError } = await db.from("profiles").select("subscription_plan, subscription_status, subscription_renews_at, subscription_auto_renew, stripe_subscription_id").eq("user_id", user.id).maybeSingle();
    if (profileError) throw profileError;
    const keepsPremiumAccess = profile && hasPaidAccess(
      normalizeSubscriptionPlan(profile.subscription_plan),
      normalizeSubscriptionStatus(profile.subscription_status),
      profile.subscription_renews_at,
      Date.now(),
      profile.subscription_auto_renew,
    );
    if (keepsPremiumAccess) {
      return NextResponse.json({ error: "Ya tienes una suscripción activa. Podrás cambiar de plan cuando finalice el periodo actual." }, { status: 409 });
    }

    const now = Date.now();
    const gift = await getCurrentPremiumGift(user.id);
    const giftEnd = gift && hasGiftAccess(gift, now) ? Math.floor(Date.parse(gift.endsAt) / 1000) : null;
    if (giftEnd && giftEnd * 1000 < now + 48 * 60 * 60 * 1000) {
      return NextResponse.json({ error: "Tu regalo está a punto de terminar. Podrás contratar el plan cuando finalice." }, { status: 409 });
    }
    if (giftEnd && !process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
      return NextResponse.json({ error: "La contratación durante un regalo solo está habilitada en Stripe de pruebas." }, { status: 503 });
    }
    const stripe = getStripeClient();
    if (premiumGiftsEnabled()) {
      await closeOpenCheckouts(stripe, user.id, profile?.stripe_subscription_id ?? null);
      if (profile?.stripe_subscription_id) {
        const existing = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
        if (!["canceled", "incomplete_expired"].includes(existing.status)) {
          return NextResponse.json({ error: "Ya tienes una suscripción de Stripe. Revisa su estado antes de contratar otra." }, { status: 409 });
        }
      }
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: user.email ?? undefined,
      line_items: [{ price: getStripePriceId(parsed.data.plan), quantity: 1 }],
      success_url: parsed.data.successUrl ?? `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/account?checkout=success`,
      cancel_url: parsed.data.cancelUrl ?? `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/account?checkout=cancelled`,
      client_reference_id: user.id,
      metadata: {
        user_id: user.id,
        plan: parsed.data.plan,
      },
      subscription_data: {
        ...(giftEnd ? { trial_end: giftEnd } : {}),
        metadata: {
          user_id: user.id,
          plan: parsed.data.plan,
        },
      },
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url });
    });
  } catch (error) {
    if (error instanceof PremiumGiftOperationBusyError || error instanceof StripeCheckoutInProgressError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Unable to create Stripe checkout session", error);
    return NextResponse.json({ error: "No se pudo iniciar la contratación. Inténtalo de nuevo." }, { status: 500 });
  }
}
