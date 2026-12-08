import { NextResponse } from "next/server";
import { z } from "zod";

import { cancelAccountSubscriptions } from "@/lib/admin-account-billing";
import { adminAccountControlsEnabled, isAccountManagementAllowed } from "@/lib/admin-account-controls";
import { isAdminUser } from "@/lib/admin-access";
import { PremiumGiftOperationBusyError, withPremiumGiftOperationLock } from "@/lib/premium-gifts-server";
import { getStripeClient } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("block") }),
  z.object({ action: z.literal("unblock") }),
  z.object({ action: z.literal("delete"), email: z.string().email() }),
]);

export async function POST(request: Request, context: { params: Promise<{ userId: string }> }) {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Debes iniciar sesión." }, { status: 401 });
  if (!isAdminUser(auth.user)) return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
  if (!adminAccountControlsEnabled()) return NextResponse.json({ error: "La gestión de cuentas aún no está habilitada para pruebas." }, { status: 503 });

  const { userId } = await context.params;
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!z.string().uuid().safeParse(userId).success || !body.success) {
    return NextResponse.json({ error: "Datos de cuenta no válidos." }, { status: 400 });
  }
  if (!isAccountManagementAllowed(userId)) {
    return NextResponse.json({ error: "La gestión de esta cuenta no está autorizada en la configuración local." }, { status: 403 });
  }
  const action = body.data;
  const db = createAdminClient();
  const { data: guardReady, error: guardError } = await db.rpc("account_controls_ready");
  if (guardError || !guardReady) {
    console.error("La protección de cuentas bloqueadas no está disponible", guardError?.message ?? "Faltan políticas de bloqueo.");
    return NextResponse.json({ error: "Falta activar la protección de acceso en la base de datos." }, { status: 503 });
  }

  let deleted = false;
  let deletionStarted = false;
  try {
    return await withPremiumGiftOperationLock(userId, async () => {
      const { data: target, error: targetError } = await db.auth.admin.getUserById(userId);
      if (targetError?.status === 404) return NextResponse.json({ error: "No se pudo encontrar la cuenta." }, { status: 404 });
      if (targetError) throw targetError;
      if (!target.user) throw new Error("Supabase no devolvió la cuenta solicitada.");
      if (userId === auth.user.id || isAdminUser(target.user)) {
        return NextResponse.json({ error: "No se puede gestionar una cuenta de administración desde aquí." }, { status: 403 });
      }
      if (action.action === "delete" && (!target.user.email || action.email !== target.user.email)) {
        return NextResponse.json({ error: "El correo de confirmación no coincide." }, { status: 400 });
      }

      if (action.action !== "delete") {
        const { error } = await db.auth.admin.updateUserById(userId, { ban_duration: action.action === "block" ? "876000h" : "none" });
        if (error) throw error;
        const { error: auditError } = await db.from("audit_events").insert({
          user_id: null, entity_type: "account", entity_id: userId, action: "update",
          metadata: { actor_user_id: auth.user.id, source: "admin_panel", operation: action.action },
        });
        if (auditError) {
          console.error("No se pudo registrar el cambio de acceso", auditError.message);
          return NextResponse.json({ error: "El acceso ha cambiado, pero no se pudo registrar la operación. Actualiza la página y revísalo." }, { status: 500 });
        }
        return NextResponse.json({ ok: true });
      }

      const { data: profile, error: profileError } = await db.from("profiles")
        .select("stripe_customer_id, stripe_subscription_id").eq("user_id", userId).maybeSingle();
      if (profileError) throw profileError;
      const { data: gift, error: giftError } = await db.from("premium_gifts")
        .select("status, stripe_subscription_id, stripe_schedule_id").eq("user_id", userId)
        .in("status", ["preparing", "active"]).maybeSingle();
      if (giftError) throw giftError;
      if (gift?.status === "preparing") {
        return NextResponse.json({ error: "Hay un regalo en preparación. Resuelve esa operación antes de eliminar la cuenta." }, { status: 409 });
      }

      deletionStarted = true;
      const { error: banError } = await db.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
      if (banError) throw banError;
      await cancelAccountSubscriptions(getStripeClient(), userId, profile?.stripe_customer_id ?? null,
        [profile?.stripe_subscription_id ?? null, gift?.stripe_subscription_id ?? null], gift?.stripe_schedule_id ?? null);
      const { error: auditError } = await db.from("audit_events").insert({
        user_id: null, entity_type: "account", entity_id: userId, action: "update",
        metadata: { actor_user_id: auth.user.id, source: "admin_panel", stage: "deletion_pending_after_stripe_cancellation" },
      });
      if (auditError) throw auditError;
      const { error: deleteError } = await db.auth.admin.deleteUser(userId);
      if (deleteError) throw deleteError;
      deleted = true;
      const { error: completionError } = await db.from("audit_events").insert({
        user_id: null, entity_type: "account", entity_id: userId, action: "delete",
        metadata: { actor_user_id: auth.user.id, source: "admin_panel" },
      });
      if (completionError) {
        console.error("La cuenta fue eliminada, pero falló el registro de auditoría", completionError.message);
        return NextResponse.json({ error: "La cuenta fue eliminada, pero no se pudo registrar la operación. Revisa la auditoría." }, { status: 500 });
      }
      return NextResponse.json({ deleted: true });
    }, () => deleted);
  } catch (error) {
    if (error instanceof PremiumGiftOperationBusyError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("No se pudo gestionar la cuenta", error);
    return NextResponse.json({
      error: deletionStarted
        ? "La eliminación no se ha completado. La cuenta puede haber quedado bloqueada y la suscripción cancelada. Revisa Stripe y vuelve a intentarlo."
        : "No se pudo gestionar la cuenta. Inténtalo de nuevo.",
    }, { status: 500 });
  }
}
