import { NextResponse } from "next/server";
import { z } from "zod";

import { giftEndDate } from "@/features/subscription/gifts";
import { buildGiftSchedule } from "@/features/subscription/gift-schedule";
import { isAdminUser } from "@/lib/admin-access";
import { PremiumGiftOperationBusyError, premiumGiftsEnabled, withPremiumGiftOperationLock } from "@/lib/premium-gifts-server";
import { getStripeClient } from "@/lib/stripe";
import { closeOpenCheckouts, StripeCheckoutInProgressError } from "@/lib/stripe-checkouts-server";
import { syncSubscription } from "@/lib/stripe-subscription-sync-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({ months: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]) });
type RouteContext = { params: Promise<{ userId: string }> };

export async function DELETE(request: Request, context: RouteContext) {
    const authClient = await createClient();
    const { data: auth } = await authClient.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Debes iniciar sesión." }, { status: 401 });
    if (!isAdminUser(auth.user)) return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
    if (!premiumGiftsEnabled()) return NextResponse.json({ error: "Los regalos Premium aún no están habilitados." }, { status: 503 });

    const { userId } = await context.params;
    const parsed = z.object({ giftId: z.string().uuid() }).safeParse(await request.json().catch(() => null));
    if (!z.string().uuid().safeParse(userId).success || !parsed.success) {
      return NextResponse.json({ error: "Usuario o regalo no válidos." }, { status: 400 });
    }

    try {
      return await withPremiumGiftOperationLock(userId, async () => {
        const db = createAdminClient();
        const { data: gift, error: giftError } = await db.from("premium_gifts").select("*")
          .eq("user_id", userId).eq("id", parsed.data.giftId).maybeSingle();
        if (giftError) throw giftError;
        if (!gift || gift.status !== "active") {
          return NextResponse.json({ error: "El regalo ya no está disponible. Actualiza la página." }, { status: 409 });
        }
        const now = Date.now();
        const start = Date.parse(gift.starts_at);
        const end = Date.parse(gift.ends_at);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error("Fechas de regalo inválidas.");
        if (end <= now) {
          return NextResponse.json({ error: "El regalo ya ha terminado. Actualiza la página o asigna otro." }, { status: 409 });
        }
        if (end <= now + 300000 || (start > now && start <= now + 300000)) {
          return NextResponse.json({ error: "El regalo está cambiando de estado. Espera unos minutos y revisa la suscripción." }, { status: 409 });
        }
        const { data: profile, error: profileError } = await db.from("profiles").select("stripe_subscription_id")
          .eq("user_id", userId).maybeSingle();
        if (profileError) throw profileError;
        if (!profile) return NextResponse.json({ error: "El usuario no tiene perfil." }, { status: 404 });
        if (gift.stripe_subscription_id && profile.stripe_subscription_id &&
            gift.stripe_subscription_id !== profile.stripe_subscription_id) {
          return NextResponse.json({ error: "La suscripción ha cambiado. Revisa Stripe antes de retirar el regalo." }, { status: 409 });
        }

        const stripe = getStripeClient();
        const subscriptionId = gift.stripe_subscription_id ?? profile.stripe_subscription_id;
        await closeOpenCheckouts(stripe, userId, subscriptionId);
        if (subscriptionId) {
          let subscription = await stripe.subscriptions.retrieve(subscriptionId);
          if (subscription.metadata.user_id !== userId) {
            return NextResponse.json({ error: "La suscripción no corresponde a este usuario." }, { status: 409 });
          }
          let cancelled = subscription.cancel_at_period_end || subscription.cancel_at !== null;
          const actualScheduleId = typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule?.id;
          if (gift.stripe_schedule_id) {
            const schedule = await stripe.subscriptionSchedules.retrieve(gift.stripe_schedule_id);
            const releasedSubscription = schedule.released_subscription;
            if (schedule.end_behavior !== "release" && schedule.end_behavior !== "cancel") {
              return NextResponse.json({ error: "El calendario de Stripe requiere revisión." }, { status: 409 });
            }
            if (schedule.end_behavior === "release" && cancelled) {
              return NextResponse.json({ error: "La cancelación de Stripe ha cambiado. Revisa la suscripción antes de continuar." }, { status: 409 });
            }
            cancelled = cancelled || schedule.end_behavior === "cancel";
            if (schedule.status === "active" && actualScheduleId === schedule.id) {
              const phase = schedule.phases.find((item) => item.start_date === start / 1000 && item.end_date === end / 1000);
              if (!phase || phase.trial_end !== end / 1000) {
                return NextResponse.json({ error: "El calendario del regalo ha cambiado. Revisa Stripe antes de continuar." }, { status: 409 });
              }
              if (start > now && (subscription.status !== "active" || subscription.items.data[0]?.current_period_end !== start / 1000)) {
                return NextResponse.json({ error: "El periodo de pago ha cambiado. Revisa Stripe antes de continuar." }, { status: 409 });
              }
              if (start <= now && (subscription.status !== "trialing" || subscription.trial_end !== end / 1000)) {
                return NextResponse.json({ error: "El periodo gratuito ha cambiado. Revisa Stripe antes de continuar." }, { status: 409 });
              }
              await stripe.subscriptionSchedules.release(schedule.id, {}, { idempotencyKey: `premium-gift-${gift.id}-revoke-release` });
            } else if (schedule.status !== "released" || releasedSubscription !== subscription.id || actualScheduleId) {
              return NextResponse.json({ error: "El calendario de Stripe ha cambiado. Revisa la suscripción antes de continuar." }, { status: 409 });
            }
          } else if (actualScheduleId || start > now) {
            return NextResponse.json({ error: "La suscripción tiene un calendario que requiere revisión." }, { status: 409 });
          }

          if (!["canceled", "incomplete_expired"].includes(subscription.status)) {
            if (start > now) {
              if (subscription.status !== "active" || subscription.items.data[0]?.current_period_end !== start / 1000) {
                return NextResponse.json({ error: "El periodo de pago ha cambiado. Revisa Stripe antes de continuar." }, { status: 409 });
              }
              if (cancelled && !subscription.cancel_at_period_end) {
                subscription = await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: true },
                  { idempotencyKey: `premium-gift-${gift.id}-revoke-cancel-at-end` });
              }
            } else if (cancelled && subscription.status === "trialing" && subscription.trial_end === end / 1000) {
              subscription = await stripe.subscriptions.cancel(subscription.id, { prorate: false, invoice_now: false },
                { idempotencyKey: `premium-gift-${gift.id}-revoke-cancel` });
            } else if (!cancelled && subscription.status === "trialing" && subscription.trial_end === end / 1000) {
              subscription = await stripe.subscriptions.update(subscription.id, {
                trial_end: "now",
                proration_behavior: "none",
                metadata: { premium_gift_revoked: gift.id },
              }, { idempotencyKey: `premium-gift-${gift.id}-revoke-trial` });
            } else if (subscription.metadata.premium_gift_revoked !== gift.id) {
              return NextResponse.json({ error: "El periodo gratuito ha cambiado. Revisa Stripe antes de continuar." }, { status: 409 });
            }
          }
          await syncSubscription(subscription, userId, stripe, subscription.status === "canceled");
        }
        const { data: saved, error: saveError } = await db.from("premium_gifts")
          .update({ status: "revoked", updated_at: new Date().toISOString() })
          .eq("id", gift.id).eq("status", "active").select("id").maybeSingle();
        if (saveError) throw saveError;
        if (!saved) throw new Error("No se pudo confirmar la retirada del regalo.");
        return NextResponse.json({ revoked: true });
      });
    } catch (error) {
      if (error instanceof PremiumGiftOperationBusyError || error instanceof StripeCheckoutInProgressError) {
        return NextResponse.json({ error: error.message }, { status: 409 });
      }
      console.error("No se pudo retirar el regalo Premium", error);
      return NextResponse.json({ error: "No se pudo completar la retirada. Revisa Stripe y reintenta antes de hacer otros cambios." }, { status: 500 });
    }
  }

export async function POST(request: Request, context: RouteContext) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Debes iniciar sesión." }, { status: 401 });
  if (!isAdminUser(auth.user)) return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
  if (!premiumGiftsEnabled()) return NextResponse.json({ error: "Los regalos Premium aún no están habilitados." }, { status: 503 });

  const { userId } = await context.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!z.string().uuid().safeParse(userId).success || !parsed.success) {
    return NextResponse.json({ error: "Usuario o duración no válidos." }, { status: 400 });
  }

  try {
    return await withPremiumGiftOperationLock(userId, async () => {
    const db = createAdminClient();
    const { data: profile, error: profileError } = await db.from("profiles")
      .select("user_id, subscription_plan, subscription_status, stripe_subscription_id")
      .eq("user_id", userId).maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return NextResponse.json({ error: "El usuario no tiene perfil." }, { status: 404 });

    const { data: openGift, error: lookupError } = await db.from("premium_gifts").select("*")
      .eq("user_id", userId).in("status", ["preparing", "active"]).maybeSingle();
    if (lookupError) throw lookupError;
    let gift = openGift;
    if (gift?.status === "active" && Date.parse(gift.ends_at) <= Date.now()) {
      const { data: finished, error: finishError } = await db.from("premium_gifts")
        .update({ status: "finished", updated_at: new Date().toISOString() })
        .eq("id", gift.id).eq("status", "active").select("id").maybeSingle();
      if (finishError) throw finishError;
      if (!finished) return NextResponse.json({ error: "El regalo ha cambiado. Actualiza la página." }, { status: 409 });
      gift = null;
    }
    if (gift?.status === "active") {
      return NextResponse.json({ error: "Este usuario ya tiene un regalo vigente o pendiente." }, { status: 409 });
    }
    if (gift && gift.months !== parsed.data.months) {
      return NextResponse.json({ error: "Hay un regalo en preparación. Reintenta con la misma duración." }, { status: 409 });
    }

    const stripeId = gift?.stripe_subscription_id ?? profile.stripe_subscription_id;
    const stripe = getStripeClient();
    let subscription = null;
    if (stripeId) {
      subscription = await stripe.subscriptions.retrieve(stripeId);
      if (subscription.metadata.user_id !== userId) {
        return NextResponse.json({ error: "La suscripción de Stripe no corresponde a este usuario." }, { status: 409 });
      }
      if (subscription.status !== "active" || subscription.cancel_at_period_end || subscription.cancel_at ||
          subscription.items.data.length !== 1 || subscription.discounts.length || subscription.pause_collection ||
          subscription.pending_update || subscription.automatic_tax.enabled || subscription.billing_thresholds ||
          subscription.application_fee_percent !== null || subscription.on_behalf_of || subscription.transfer_data ||
          subscription.items.data[0]?.discounts.length || subscription.items.data[0]?.billing_thresholds ||
          (!gift && subscription.schedule)) {
        return NextResponse.json({ error: "La suscripción requiere revisión antes de programar un regalo." }, { status: 409 });
      }
    } else if (profile.subscription_plan !== "free" && profile.subscription_status === "active") {
      return NextResponse.json({ error: "El plan activo no está vinculado a una suscripción de Stripe. Revisa el plan antes de asignar el regalo." }, { status: 409 });
    }
    if (!gift) await closeOpenCheckouts(stripe, userId, stripeId);

    if (!gift) {
      const startSeconds = subscription ? subscription.items.data[0].current_period_end : Math.floor(Date.now() / 1000);
      if (!Number.isInteger(startSeconds) || (subscription && startSeconds <= Math.floor(Date.now() / 1000) + 300)) {
        return NextResponse.json({ error: "El periodo de pago está terminando. Espera a que se actualice antes de asignar el regalo." }, { status: 409 });
      }
      const startsAt = new Date(startSeconds * 1000).toISOString();
      const { data: inserted, error: insertError } = await db.from("premium_gifts").insert({
        user_id: userId,
        months: parsed.data.months,
        starts_at: startsAt,
        ends_at: giftEndDate(startsAt, parsed.data.months),
        status: subscription ? "preparing" : "active",
        stripe_subscription_id: subscription?.id ?? null,
        created_by: auth.user.id,
      }).select("*").single();
      if (insertError?.code === "23505") return NextResponse.json({ error: "Ya se está asignando un regalo a este usuario." }, { status: 409 });
      if (insertError) throw insertError;
      gift = inserted;
    }

    if (gift.status === "preparing" && subscription) {
      if (Date.parse(gift.starts_at) <= Date.now() + 300000) {
        return NextResponse.json({ error: "No se completó la programación antes del fin del periodo. Revisa el regalo en Stripe." }, { status: 409 });
      }
      const schedule = await stripe.subscriptionSchedules.create(
        { from_subscription: subscription.id },
        { idempotencyKey: `premium-gift-${gift.id}-create` },
      );
      if (schedule.phases.length !== 1) throw new Error("La suscripción tiene fases inesperadas.");
      let params;
      try {
        params = buildGiftSchedule(schedule.phases[0], Date.parse(gift.starts_at) / 1000, Date.parse(gift.ends_at) / 1000);
      } catch (error) {
        const current = await stripe.subscriptionSchedules.retrieve(schedule.id);
        if (current.status !== "active" || current.phases.length !== 1 || current.phases[0].end_date !== Date.parse(gift.starts_at) / 1000) throw error;
        await stripe.subscriptionSchedules.release(schedule.id, {}, { idempotencyKey: `premium-gift-${gift.id}-release` });
        const { error: revokeError } = await db.from("premium_gifts").update({ status: "revoked", updated_at: new Date().toISOString() })
          .eq("id", gift.id).eq("status", "preparing");
        if (revokeError) throw revokeError;
        console.error("La configuración de Stripe no admite este regalo", error);
        return NextResponse.json({ error: "La suscripción tiene una configuración que requiere revisión. No se ha programado el regalo." }, { status: 409 });
      }
      await stripe.subscriptionSchedules.update(schedule.id, params, { idempotencyKey: `premium-gift-${gift.id}-schedule` });
      const { data: saved, error: saveError } = await db.from("premium_gifts")
        .update({ status: "active", stripe_schedule_id: schedule.id, updated_at: new Date().toISOString() })
        .eq("id", gift.id).eq("status", "preparing").select("*").maybeSingle();
      if (saveError) throw saveError;
      if (!saved) {
        const { data: current, error: currentError } = await db.from("premium_gifts").select("*").eq("id", gift.id).maybeSingle();
        if (currentError) throw currentError;
        if (!current || current.status !== "active" || current.stripe_schedule_id !== schedule.id) {
          throw new Error("No se pudo confirmar el regalo en la base.");
        }
        gift = current;
      } else {
        gift = saved;
      }
    }
    if (gift.status !== "active") throw new Error("El regalo no ha terminado de prepararse.");
    return NextResponse.json({ saved: true, startsAt: gift.starts_at, endsAt: gift.ends_at });
    });
  } catch (error) {
    if (error instanceof PremiumGiftOperationBusyError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof StripeCheckoutInProgressError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("No se pudo asignar el regalo Premium", error);
    return NextResponse.json({ error: "No se pudo completar el regalo. Si se estaba programando en Stripe, revisa su estado antes de reintentar." }, { status: 500 });
  }
}
