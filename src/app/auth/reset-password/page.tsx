"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, LoaderCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { AccessLayout, AccessPasswordField, accessPrimary, accessTextLink } from "@/components/access-layout";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setStatus("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setStatus("Las contraseñas no coinciden.");
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    setIsSubmitting(false);

    if (error) {
      setStatus("No hemos podido actualizar tu contraseña. Vuelve a pedir el enlace de recuperación.");
      return;
    }

    setStatus("Tu contraseña ha sido actualizada correctamente.");
    setPasswordUpdated(true);
  }

  return (
    <AccessLayout eyebrow="Recupera tu acceso" title="Una nueva contraseña." description="Vuelve a entrar en tu espacio y continúa a tu ritmo.">
      {passwordUpdated ? <section aria-live="polite">
        <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><CheckCircle2 size={21} aria-hidden="true" /></span>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight">Contraseña actualizada</h2>
        <p className="mt-3 text-sm leading-6 text-[#647b82]">Tu contraseña se ha cambiado correctamente. Ya puedes iniciar sesión con ella.</p>
        <Link href="/login" className={`mt-6 ${accessPrimary}`}>Ir al inicio de sesión <ArrowRight size={17} aria-hidden="true" /></Link>
      </section> : <>
        <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><ShieldCheck size={21} aria-hidden="true" /></span>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight">Nueva contraseña</h2>
        <p className="mt-2 text-sm leading-6 text-[#71858c]">Introduce una contraseña de al menos 8 caracteres y repítela para confirmarla.</p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <AccessPasswordField id="new-password" label="Nueva contraseña" value={password} onChange={setPassword} newPassword />
          <AccessPasswordField id="confirm-password" label="Confirmación de contraseña" value={confirmPassword} onChange={setConfirmPassword} newPassword />
          {status && <p role="status" className="rounded-xl border border-[#d6e8e3] bg-[#f1f8f6] px-4 py-3 text-sm leading-6 text-[#315d5a]">{status}</p>}
          <button type="submit" disabled={isSubmitting} className={accessPrimary}>{isSubmitting ? <LoaderCircle size={17} className="animate-spin" /> : <>Guardar contraseña <ArrowRight size={17} aria-hidden="true" /></>}</button>
        </form>
        {!searchParams.get("code") && <p className="mt-5 text-sm text-[#647b82]">Este enlace se usa para recuperar la contraseña. Si acabas de recibirlo, puedes continuar con el cambio.</p>}
        <div className="mt-5 text-center text-sm text-[#647b82]"><Link href="/login" className={`inline-flex items-center gap-2 ${accessTextLink}`}><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio de sesión</Link></div>
      </>}
    </AccessLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f4f6f8]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
