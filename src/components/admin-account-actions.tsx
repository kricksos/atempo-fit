"use client";

import { LockKeyhole, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  userId: string;
  email?: string;
  name: string;
  blocked: boolean;
  protectedAccount: boolean;
  enabled: boolean;
  onDeleted: () => void;
  onDeleteError: (message: string) => void;
};

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

export function AdminAccountActions({ userId, email, name, blocked, protectedAccount, enabled, onDeleted, onDeleteError }: Props) {
  const router = useRouter();
  const [action, setAction] = useState<"block" | "delete" | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function submit() {
    if (!action) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/users/${userId}/account`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "delete"
          ? { action: "delete", email: confirmation }
          : { action: blocked ? "unblock" : "block" }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "No se pudo completar la operación.");
      setAction(null);
      setConfirmation("");
      if (action === "delete") onDeleted();
      else setMessage({ error: false, text: blocked ? "Cuenta desbloqueada." : "Cuenta bloqueada." });
      router.refresh();
    } catch (error) {
      const text = error instanceof TypeError || error instanceof SyntaxError
        ? "No se pudo confirmar el resultado. La cuenta o su suscripción pueden haber cambiado; actualiza y revisa Stripe antes de reintentar."
        : error instanceof Error ? error.message : "No se pudo completar la operación.";
      setMessage({ error: true, text });
      if (action === "delete") onDeleteError(text);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const disabled = !enabled || protectedAccount || busy;
  return <section className="rounded-2xl border border-[#eadbd4] bg-[#fffcfa] p-5" aria-labelledby={`account-actions-${userId}`}>
    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a46144]">Gestión de cuenta</p>
    <h3 id={`account-actions-${userId}`} className="mt-2 text-lg font-semibold">Acceso y eliminación</h3>
    <p className="mt-2 text-sm leading-6 text-[#71858c]">El bloqueo se puede revertir y no modifica la suscripción. Eliminar la cuenta es permanente.</p>
    {!enabled && <p className="mt-3 text-sm text-[#98632e]">La gestión de esta cuenta no está habilitada en la configuración local.</p>}
    {protectedAccount && <p className="mt-3 text-sm text-[#98632e]">Las cuentas de administración no se pueden gestionar desde aquí.</p>}
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" disabled={disabled} onClick={() => { setAction("block"); setConfirmation(""); setMessage(null); }} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d6b7a9] px-4 text-sm font-semibold text-[#854d37] disabled:opacity-40 ${focus}`}><LockKeyhole size={16} aria-hidden="true" /> {blocked ? "Desbloquear usuario" : "Bloquear usuario"}</button>
      <button type="button" disabled={disabled || !email} onClick={() => { setAction("delete"); setConfirmation(""); setMessage(null); }} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e4b7b2] px-4 text-sm font-semibold text-[#a23e38] disabled:opacity-40 ${focus}`}><Trash2 size={16} aria-hidden="true" /> Eliminar cuenta</button>
    </div>
    {enabled && !email && <p className="mt-2 text-xs text-[#98632e]">La eliminación requiere un correo de confirmación.</p>}
    {action === "block" && <div className="mt-4 rounded-xl border border-[#eadbd4] bg-white p-4"><p className="text-sm font-semibold text-[#854d37]">{blocked ? "Desbloquear" : "Bloquear"} a {name}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">{blocked ? "Podrá volver a acceder a su cuenta." : "Se impedirá su acceso, también en las sesiones abiertas. Los cobros de su suscripción continuarán."}</p><div className="mt-4 flex gap-2"><button type="button" disabled={busy} onClick={submit} className={`min-h-10 rounded-full bg-[#854d37] px-4 text-xs font-semibold text-white disabled:opacity-40 ${focus}`}>Confirmar {blocked ? "desbloqueo" : "bloqueo"}</button><button type="button" disabled={busy} onClick={() => setAction(null)} className={`min-h-10 rounded-full border border-[#eadbd4] px-4 text-xs font-semibold ${focus}`}>Volver</button></div></div>}
    {action === "delete" && <div className="mt-4 rounded-xl border border-[#e4b7b2] bg-white p-4"><p className="text-sm font-semibold text-[#a23e38]">Eliminar a {name}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">Esta acción es irreversible. Se cancelarán inmediatamente las suscripciones asociadas en Stripe de pruebas, sin reembolso automático, y después se eliminará la cuenta. No se cancelan suscripciones en Stripe real. Las facturas pendientes requieren revisión.</p><label className="mt-4 block text-xs font-semibold text-[#526e75]">Escribe el correo para confirmar: {email}<input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" className={`mt-2 min-h-11 w-full rounded-xl border border-[#dce8e7] bg-white px-3 text-sm ${focus}`} /></label><div className="mt-4 flex gap-2"><button type="button" disabled={busy || confirmation !== email} onClick={submit} className={`min-h-10 rounded-full bg-[#a23e38] px-4 text-xs font-semibold text-white disabled:opacity-40 ${focus}`}>Confirmar eliminación</button><button type="button" disabled={busy} onClick={() => { setAction(null); setConfirmation(""); }} className={`min-h-10 rounded-full border border-[#eadbd4] px-4 text-xs font-semibold ${focus}`}>Volver</button></div></div>}
    {message && <p role={message.error ? "alert" : "status"} className={`mt-4 text-sm ${message.error ? "text-[#a23e38]" : "text-[#08786f]"}`}>{message.text}</p>}
  </section>;
}
