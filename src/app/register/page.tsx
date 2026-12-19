"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, LoaderCircle, Mail } from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";

import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { AccessLayout, AccessPasswordField, accessField, accessPrimary, accessTextLink } from "@/components/access-layout";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [accountCreated, setAccountCreated] = useState(false);
  const [registrationUnconfirmed, setRegistrationUnconfirmed] = useState(false);
  const [bindingWarning, setBindingWarning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!acceptedTerms) {
      setStatus("Acepta la política de privacidad y los términos para continuar.");
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    const onboardingToken = window.sessionStorage.getItem("momentum_onboarding_token") ?? window.localStorage.getItem("momentum_onboarding_token");
    const confirmationUrl = new URL("/auth/callback", window.location.origin);
    if (onboardingToken) confirmationUrl.searchParams.set("onboarding_token", onboardingToken);
    let signUpData;
    try {
      const result = await createClient().auth.signUp({
        email,
        password,
        options: {
          data: { name, accepted_terms: true, consent_version: "1.0", consent_language: "es" },
          emailRedirectTo: confirmationUrl.toString(),
        },
      });
      if (result.error) {
        const statusCode = result.error.status;
        if (statusCode === undefined || statusCode === 0 || statusCode === 408 || statusCode >= 500) {
          setRegistrationUnconfirmed(true);
          setStatus("No hemos podido confirmar si se ha creado tu cuenta. Revisa tu correo y prueba a iniciar sesión antes de intentar registrarte de nuevo.");
        } else {
          setStatus("No hemos podido crear tu cuenta. Comprueba los datos e inténtalo de nuevo.");
        }
        setIsSubmitting(false);
        return;
      }
      signUpData = result.data;
    } catch (error) {
      console.error("Unable to confirm registration", error);
      setRegistrationUnconfirmed(true);
      setStatus("No hemos podido confirmar si se ha creado tu cuenta. Revisa tu correo y prueba a iniciar sesión antes de intentar registrarte de nuevo.");
      setIsSubmitting(false);
      return;
    }

    if (onboardingToken && signUpData.user?.id) {
      try {
        const response = await fetch("/api/onboarding/bind", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionToken: onboardingToken, userId: signUpData.user.id }),
        });
        if (!response.ok) {
          console.error("Unable to bind onboarding after registration", response.status);
          setBindingWarning(true);
        }
      } catch (error) {
        console.error("Unable to confirm onboarding binding", error);
        setBindingWarning(true);
      }
    }

    setAccountCreated(true);
    setStatus("Cuenta creada correctamente.");
    setIsSubmitting(false);
  }

  return (
    <AccessLayout eyebrow="Tu espacio personal" title="Empezamos contigo." description="Crea tu cuenta para guardar tu propuesta y registrar tu progreso." footer={<p className="border-t border-[#dce7e6] py-5 text-center text-xs leading-5 text-[#71858c]">Consulta también el <Link href="/health-safety" className={accessTextLink}>aviso de salud y seguridad</Link> antes de utilizar las recomendaciones.</p>}>
      {accountCreated ? <section aria-live="polite">
        <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><Mail size={21} aria-hidden="true" /></span>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight">Confirma tu correo</h2>
        <p className="mt-3 text-sm leading-6 text-[#647b82]">Hemos enviado un enlace de confirmación a <strong className="break-all text-[#172f3b]">{email}</strong>.</p>
        <p className="mt-4 flex gap-2 rounded-xl bg-[#f1f8f6] p-4 text-sm leading-6 text-[#315d5a]"><CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> Abre el enlace desde el mismo dispositivo. Cuando confirmes el correo, podrás iniciar sesión y acceder a tu perfil.</p>
        {bindingWarning && <p role="status" className="mt-4 text-sm leading-6 text-[#815c32]">No hemos podido confirmar la vinculación de tu cuestionario. Abre el enlace del correo para volver a intentarlo.</p>}
        <Link href="/login" className={`mt-6 ${accessPrimary}`}>Ir al inicio de sesión <ArrowRight size={17} aria-hidden="true" /></Link>
        <p className="mt-4 text-center text-xs leading-5 text-[#71858c]">Si no lo encuentras, revisa la carpeta de spam.</p>
      </section> : <>
        <h2 className="text-2xl font-semibold tracking-tight">Crear cuenta gratuita</h2>
        <p className="mt-2 text-sm leading-6 text-[#71858c]">Elige cómo quieres continuar.</p>
        <GoogleSignInButton flow="signup" acceptedTerms={acceptedTerms} onStatusChange={setStatus} />
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <h3 className="text-base font-semibold text-[#173b44]">Crear cuenta con email y contraseña</h3>
          <label className="block text-sm font-semibold">Nombre<input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Tu nombre" className={accessField} /></label>
          <label className="block text-sm font-semibold">Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@email.com" className={accessField} /></label>
          <AccessPasswordField value={password} onChange={setPassword} newPassword minLength={8} />
          <label className="flex items-start gap-3 text-sm leading-6 text-[#647b82]"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-1 size-4 shrink-0 accent-[#08786f]" /><span>Acepto la <Link href="/privacy" className={accessTextLink}>política de privacidad</Link> y los <Link href="/terms" className={accessTextLink}>términos de uso</Link>.</span></label>
          {status && <p role="status" className="rounded-xl border border-[#d6e8e3] bg-[#f1f8f6] px-4 py-3 text-sm leading-6 text-[#315d5a]">{status}</p>}
          {registrationUnconfirmed && <p className="text-sm leading-6 text-[#71858c]">Si no llega el correo y no puedes acceder, recarga la página para volver a intentarlo.</p>}
          <button type="submit" disabled={isSubmitting || registrationUnconfirmed} className={accessPrimary}>{isSubmitting ? <LoaderCircle size={17} className="animate-spin" /> : <>Crear mi cuenta <ArrowRight size={17} aria-hidden="true" /></>}</button>
        </form>
        <div className="mt-5 text-center text-sm text-[#647b82]"><Link href="/login" className={`inline-flex items-center gap-2 ${accessTextLink}`}><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio de sesión</Link></div>
      </>}
    </AccessLayout>
  );
}
