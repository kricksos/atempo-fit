"use client";

import { ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";

import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { AccessLayout, AccessPasswordField, accessField, accessPrimary, accessTextLink } from "@/components/access-layout";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [needsProfileRecovery, setNeedsProfileRecovery] = useState(false);
  const [canRetryConversion, setCanRetryConversion] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const completeLogin = useCallback(async () => {
    setIsSubmitting(true);
    setStatus(null);
    setNeedsProfileRecovery(false);
    setCanRetryConversion(false);

    try {
      const params = new URLSearchParams(window.location.search);
      const loginMethod = params.get("oauth") === "1" ? "Google" : "email y contraseña";
      const queryToken = params.get("onboarding_token");
      const sessionToken = queryToken ?? window.sessionStorage.getItem("momentum_onboarding_token") ?? window.localStorage.getItem("momentum_onboarding_token");
      const resumeConversion = window.sessionStorage.getItem("momentum_conversion_retry") === "1";
      window.sessionStorage.setItem("momentum_conversion_retry", "1");
      const conversionResponse = await fetch("/api/onboarding/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(sessionToken ? { sessionToken } : {}), resumeConversion }),
      });
      const conversionResult = (await conversionResponse.json()) as { converted?: boolean; planningMode?: "auto" | "manual"; error?: string };

      if (conversionResponse.status === 409 && conversionResult.error === "Onboarding session is invalid or expired." && params.get("oauth") === "1") {
        window.sessionStorage.removeItem("momentum_conversion_retry");
        setIsSubmitting(false);
        router.push("/onboarding");
        return;
      }

      if (!conversionResponse.ok) {
        setIsSubmitting(false);
        const invalidSession = conversionResult.error === "Onboarding session is invalid or expired.";
        if (invalidSession) window.sessionStorage.removeItem("momentum_conversion_retry");
        setNeedsProfileRecovery(true);
        setCanRetryConversion(!invalidSession);
        setStatus(invalidSession
          ? `Has iniciado sesión con ${loginMethod}, pero el cuestionario no está disponible o ha caducado. Puedes completarlo de nuevo.`
          : `Has iniciado sesión con ${loginMethod}, pero no hemos podido terminar de guardar tu perfil. Comprueba tu conexión y vuelve a intentarlo.`);
        return;
      }

      if (typeof conversionResult.converted !== "boolean") throw new Error("Invalid onboarding conversion response");
      window.sessionStorage.removeItem("momentum_conversion_retry");
      if (conversionResult.converted) {
        window.sessionStorage.removeItem("momentum_onboarding_token");
        window.localStorage.removeItem("momentum_onboarding_token");
        if (conversionResult.planningMode !== "manual") {
          router.push("/plans/generate");
          return;
        }
      }

      router.push(conversionResult.converted && conversionResult.planningMode === "manual" ? "/workout/builder" : "/dashboard");
    } catch (error) {
      console.error("Unable to complete login", error);
      setIsSubmitting(false);
      setNeedsProfileRecovery(true);
      setCanRetryConversion(true);
      const loginMethod = new URLSearchParams(window.location.search).get("oauth") === "1" ? "Google" : "email y contraseña";
      setStatus(`Has iniciado sesión con ${loginMethod}, pero no hemos podido confirmar que tu perfil esté completo. Comprueba tu conexión y vuelve a intentarlo.`);
    }
  }, [router]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const message = error ?? (params.get("confirmed") === "1"
      ? params.get("binding_failed") === "1"
        ? "Email confirmado. No hemos podido vincular tu cuestionario todavía; inicia sesión para volver a intentarlo."
        : "Email confirmado. Ya puedes iniciar sesión."
      : null);
    if (message) {
      const timer = window.setTimeout(() => setStatus(message), 0);
      return () => window.clearTimeout(timer);
    }
    if (params.get("oauth") === "1") {
      const timer = window.setTimeout(() => void completeLogin(), 0);
      return () => window.clearTimeout(timer);
    }
  }, [completeLogin]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setStatus(null);
    setNeedsProfileRecovery(false);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        setIsSubmitting(false);
        setStatus(error.status === undefined || error.status === 0 || error.status === 408 || error.status >= 500
          ? "No hemos podido confirmar el acceso. Comprueba tu conexión e inténtalo de nuevo."
          : "No hemos podido iniciar sesión. Comprueba tu email y contraseña.");
        return;
      }

      await completeLogin();
    } catch (error) {
      console.error("Unable to sign in", error);
      setIsSubmitting(false);
      setStatus("No hemos podido confirmar el acceso. Comprueba tu conexión e inténtalo de nuevo.");
    }
  }

  return (
    <AccessLayout eyebrow="Bienvenido de nuevo" title="Tu progreso sigue aquí." description="Accede a tu cuenta y continúa a tu ritmo.">
      <h2 className="text-2xl font-semibold tracking-tight">Iniciar sesión</h2>
      <p className="mt-2 text-sm leading-6 text-[#71858c]">Elige cómo quieres continuar.</p>
      <GoogleSignInButton flow="login" onStatusChange={setStatus} />
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <h3 className="text-base font-semibold text-[#173b44]">Acceso con email y contraseña</h3>
        <label className="block text-sm font-semibold">Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@email.com" className={accessField} /></label>
        <AccessPasswordField value={password} onChange={setPassword} />
        {status && <p role="status" className="rounded-xl border border-[#d6e8e3] bg-[#f1f8f6] px-4 py-3 text-sm leading-6 text-[#315d5a]">{status}</p>}
        {(canRetryConversion || needsProfileRecovery) && <div className="grid gap-3 rounded-xl border border-[#e1e9eb] bg-[#f8fafb] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#71858c]">Recuperar tu perfil</p>
          {canRetryConversion && <button type="button" disabled={isSubmitting} onClick={() => void completeLogin()} className={`w-fit text-left text-sm ${accessTextLink}`}>Reintentar guardar mi perfil</button>}
          {needsProfileRecovery && <Link href="/onboarding?restart=1" className={`w-fit text-left text-sm ${accessTextLink}`}>Repetir cuestionario para completar mi perfil</Link>}
        </div>}
        <button type="submit" disabled={isSubmitting} className={accessPrimary}>{isSubmitting ? <LoaderCircle size={17} className="animate-spin" /> : <>Iniciar sesión <ArrowRight size={17} aria-hidden="true" /></>}</button>
      </form>
      <div className="mt-5 space-y-4 text-center text-sm text-[#647b82]"><Link href="/forgot-password" className={accessTextLink}>He olvidado mi contraseña</Link><p>¿Aún no tienes cuenta? <Link href="/register" className={accessTextLink}>Crear cuenta</Link></p></div>
      <p className="mt-5 text-center text-xs leading-5 text-[#71858c]">Al continuar, aceptas nuestra <Link href="/terms" className={accessTextLink}>política de uso</Link> y <Link href="/privacy" className={accessTextLink}>política de privacidad</Link>.</p>
    </AccessLayout>
  );
}
