"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, LoaderCircle, Mail } from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { AccessLayout, accessField, accessPrimary, accessTextLink } from "@/components/access-layout";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    setEmailSent(false);

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });

    setIsSubmitting(false);

    if (error) {
      setStatus("No hemos podido enviar el correo de recuperación. Comprueba el email e inténtalo de nuevo.");
      return;
    }

    setStatus("Te hemos enviado un correo para restablecer tu contraseña.");
    setEmailSent(true);
  }

  return (
    <AccessLayout eyebrow="Estamos para ayudarte" title="Vuelve a tu espacio." description="Te ayudamos a recuperar el acceso a tu cuenta.">
      {emailSent ? <section aria-live="polite">
        <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><Mail size={21} aria-hidden="true" /></span>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight">Revisa tu correo</h2>
        <p className="mt-3 text-sm leading-6 text-[#647b82]">Hemos enviado el enlace a <strong className="break-all text-[#172f3b]">{email}</strong>. Cuando lo abras podrás crear una nueva contraseña.</p>
        <p className="mt-4 flex gap-2 rounded-xl bg-[#f1f8f6] p-4 text-sm leading-6 text-[#315d5a]"><CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> Por seguridad, no puedes solicitar otro enlace desde esta pantalla.</p>
        <Link href="/login" className={`mt-6 ${accessPrimary}`}>Volver al inicio de sesión <ArrowRight size={17} aria-hidden="true" /></Link>
      </section> : <>
        <h2 className="text-2xl font-semibold tracking-tight">Recuperar contraseña</h2>
        <p className="mt-2 text-sm leading-6 text-[#71858c]">Introduce el correo de tu cuenta para solicitar un enlace.</p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm font-semibold">Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={accessField} placeholder="tu@email.com" /></label>
          {status && <p role="status" className="rounded-xl border border-[#d6e8e3] bg-[#f1f8f6] px-4 py-3 text-sm leading-6 text-[#315d5a]">{status}</p>}
          <button type="submit" disabled={isSubmitting} className={accessPrimary}>{isSubmitting ? <LoaderCircle size={17} className="animate-spin" /> : <>Enviar enlace <ArrowRight size={17} aria-hidden="true" /></>}</button>
        </form>
        <div className="mt-5 text-center text-sm text-[#647b82]"><Link href="/login" className={`inline-flex items-center gap-2 ${accessTextLink}`}><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio de sesión</Link></div>
      </>}
    </AccessLayout>
  );
}
