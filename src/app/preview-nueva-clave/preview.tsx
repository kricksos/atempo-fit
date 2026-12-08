"use client";

import { ArrowRight, CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AccessLayout, AccessPasswordField, accessPrimary, accessTextLink } from "@/components/access-layout";

export function ResetPasswordPreview() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setError("");
    setComplete(true);
  }

  function restart() {
    setPassword("");
    setConfirmation("");
    setError("");
    setComplete(false);
  }

  return <AccessLayout eyebrow="Recupera tu acceso" title="Una nueva contraseña." description="Vuelve a entrar en tu espacio y continúa a tu ritmo." note={<div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra de nueva contraseña.</strong> Usa datos ficticios: no se modifica ninguna cuenta.</div>}>
    {complete ? <section aria-live="polite">
      <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><CheckCircle2 size={21} aria-hidden="true" /></span>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Ejemplo de confirmación</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">Contraseña actualizada</h2>
      <p className="mt-3 text-sm leading-6 text-[#647b82]">En el proceso real, ya podrías iniciar sesión con tu nueva contraseña.</p>
      <p className="mt-4 rounded-xl bg-[#f1f8f6] p-4 text-sm leading-6 text-[#315d5a]">Esto es solo una muestra: no se ha cambiado ninguna contraseña.</p>
      <button type="button" onClick={restart} className={`mt-6 ${accessPrimary}`}><RotateCcw size={17} aria-hidden="true" /> Probar de nuevo</button>
    </section> : <>
      <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><ShieldCheck size={21} aria-hidden="true" /></span>
      <h2 className="mt-5 text-2xl font-semibold tracking-tight">Nueva contraseña</h2>
      <p className="mt-2 text-sm leading-6 text-[#71858c]">Introduce una contraseña de al menos 8 caracteres y repítela para confirmarla.</p>
      <form onSubmit={submit} autoComplete="off" className="mt-5 space-y-4">
        <AccessPasswordField id="preview-new-password" label="Nueva contraseña" value={password} onChange={setPassword} newPassword />
        <AccessPasswordField id="preview-confirm-password" label="Confirmación de contraseña" value={confirmation} onChange={setConfirmation} newPassword />
        {error && <p role="status" className="rounded-xl border border-[#d6e8e3] bg-[#f1f8f6] px-4 py-3 text-sm leading-6 text-[#315d5a]">{error}</p>}
        <button type="submit" className={accessPrimary}>Guardar contraseña <ArrowRight size={17} aria-hidden="true" /></button>
      </form>
      <p className="mt-5 text-center text-xs leading-5 text-[#71858c]">Esta pantalla es solo una demostración; no necesitas usar tu contraseña real.</p>
      <button type="button" onClick={restart} className={`mt-4 block w-full text-center text-sm ${accessTextLink}`}>Limpiar datos de ejemplo</button>
    </>}
  </AccessLayout>;
}
