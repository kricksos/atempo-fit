"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { GoogleMark } from "@/components/google-sign-in-button";

type Screen = "login" | "register" | "recover";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const field = `mt-2 min-h-12 w-full rounded-xl border border-[#dce6e8] bg-white px-4 text-sm text-[#173b44] outline-none focus:border-[#08786f] ${focus}`;
const primary = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] ${focus}`;
const textButton = `font-semibold text-[#08786f] underline-offset-4 hover:underline ${focus}`;

const content = {
  login: { eyebrow: "Bienvenido de nuevo", title: "Tu progreso sigue aquí.", description: "Accede a tu cuenta y continúa a tu ritmo.", form: "Iniciar sesión" },
  register: { eyebrow: "Tu espacio personal", title: "Empezamos contigo.", description: "Crea tu cuenta para guardar tu propuesta y registrar tu progreso.", form: "Crear cuenta gratuita" },
  recover: { eyebrow: "Estamos para ayudarte", title: "Vuelve a tu espacio.", description: "Te ayudamos a recuperar el acceso a tu cuenta.", form: "Recuperar contraseña" },
} as const;

export function SignInPreview() {
  const [screen, setScreen] = useState<Screen>("login");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [complete, setComplete] = useState(false);
  const current = content[screen];

  function navigate(next: Screen) {
    setScreen(next);
    setAcceptedTerms(false);
    setShowPassword(false);
    setFeedback("");
    setComplete(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (screen === "register" && !acceptedTerms) {
      setFeedback("Acepta la política de privacidad y los términos para continuar.");
      return;
    }
    if (screen === "login") {
      setFeedback("Inicio de sesión simulado: no se ha conectado ninguna cuenta.");
      return;
    }
    setFeedback("");
    setComplete(true);
  }

  function simulateGoogle() {
    setFeedback(screen === "register" && !acceptedTerms
      ? "Acepta la política de privacidad y los términos para continuar con Google."
      : "Acceso con Google simulado: no se ha conectado ninguna cuenta.");
  }

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra de acceso.</strong> Usa datos ficticios: no se inicia sesión, crean cuentas ni envían correos.</div>
      <header className="mt-5 flex items-center gap-3 border-b border-[#dce7e6] pb-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span>
        <span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Tu espacio personal</span></span>
      </header>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Pantallas de ejemplo">
        {([{ id: "login", label: "Iniciar sesión" }, { id: "register", label: "Crear cuenta" }, { id: "recover", label: "Recuperar acceso" }] as const).map((option) => <button key={option.id} type="button" aria-pressed={screen === option.id} onClick={() => navigate(option.id)} className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${screen === option.id ? "border-[#08786f] bg-[#e7f6f3] text-[#08786f]" : "border-[#dfe8e8] bg-white text-[#526e75] hover:bg-[#f7faf9]"} ${focus}`}>{option.label}</button>)}
      </div>

      <section className="grid items-center gap-7 py-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-16">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#08786f]">{current.eyebrow}</p>
          <h1 className="mt-3 max-w-lg text-4xl font-semibold leading-[1.05] tracking-[-0.06em] sm:text-6xl">{current.title}</h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-[#647b82] sm:text-base">{current.description}</p>
          <div className="mt-6 hidden max-w-md rounded-2xl border border-[#d8e9e4] bg-[#eef8f5] p-4 text-sm leading-6 text-[#526e75] lg:flex lg:items-start lg:gap-3"><LockKeyhole size={19} className="mt-0.5 shrink-0 text-[#08786f]" aria-hidden="true" /><p>Tu entrenamiento, nutrición y progreso, en un mismo lugar.</p></div>
        </div>

        <div className="min-w-0 rounded-[1.75rem] border border-[#e1e9eb] bg-white p-5 shadow-[0_18px_50px_rgba(19,43,57,0.06)] sm:p-8">
          {complete ? <section aria-live="polite">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><Mail size={21} aria-hidden="true" /></span>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Ejemplo de confirmación</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">{screen === "register" ? "Confirma tu correo" : "Revisa tu correo"}</h2>
            <p className="mt-3 text-sm leading-6 text-[#647b82]">{screen === "register" ? "En el registro real recibirías un enlace para confirmar tu cuenta." : "En la recuperación real recibirías un enlace para crear una nueva contraseña."}</p>
            <p className="mt-4 flex gap-2 rounded-xl bg-[#f1f8f6] p-4 text-sm leading-6 text-[#315d5a]"><CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> Esta es una muestra: no se ha enviado ningún correo.</p>
            <button type="button" onClick={() => navigate("login")} className={`mt-6 ${primary}`}>Volver al inicio de sesión <ArrowRight size={17} aria-hidden="true" /></button>
          </section> : <>
            <h2 className="text-2xl font-semibold tracking-tight">{current.form}</h2>
            <p className="mt-2 text-sm leading-6 text-[#71858c]">{screen === "recover" ? "Introduce el correo de tu cuenta para solicitar un enlace." : "Elige cómo quieres continuar."}</p>

            {screen !== "recover" && <div className="mt-6">
              <button type="button" onClick={simulateGoogle} className={`inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-[#dce6e8] bg-white px-5 text-sm font-semibold text-[#173b44] hover:bg-[#f7faf9] ${focus}`}><GoogleMark /> Continuar con Google</button>
              <div className="mt-5 flex items-center gap-3 text-xs text-[#71858c]"><span className="h-px flex-1 bg-[#e4eceb]" /><span>o con tu email</span><span className="h-px flex-1 bg-[#e4eceb]" /></div>
            </div>}

            <form key={screen} onSubmit={submit} autoComplete="off" className="mt-5 space-y-4">
              {screen === "register" && <label className="block text-sm font-semibold">Nombre<input className={field} required autoComplete="off" placeholder="Tu nombre" /></label>}
              <label className="block text-sm font-semibold">Email<input className={field} required type="email" autoComplete="off" placeholder="tu@email.com" /></label>
              {screen !== "recover" && <div><label htmlFor="preview-password" className="block text-sm font-semibold">Contraseña</label><span className="relative block"><input id="preview-password" className={`${field} pr-14`} required minLength={screen === "register" ? 8 : undefined} type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder={screen === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} className={`absolute bottom-1 right-1 grid size-10 place-items-center rounded-lg text-[#647b82] ${focus}`}>{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></span></div>}
              {screen === "register" && <label className="flex items-start gap-3 text-sm leading-6 text-[#647b82]"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-1 size-4 shrink-0 accent-[#08786f]" /><span>Acepto la <Link href="/privacy" className={textButton}>política de privacidad</Link> y los <Link href="/terms" className={textButton}>términos de uso</Link>.</span></label>}
              {feedback && <p role="status" className="rounded-xl border border-[#d6e8e3] bg-[#f1f8f6] px-4 py-3 text-sm leading-6 text-[#315d5a]">{feedback}</p>}
              <button type="submit" className={primary}>{screen === "login" ? "Iniciar sesión" : screen === "register" ? "Crear mi cuenta" : "Enviar enlace"} <ArrowRight size={17} aria-hidden="true" /></button>
            </form>

            {screen === "login" && <div className="mt-5 space-y-4 text-center text-sm text-[#647b82]"><button type="button" onClick={() => navigate("recover")} className={textButton}>He olvidado mi contraseña</button><p>¿Aún no tienes cuenta? <button type="button" onClick={() => navigate("register")} className={textButton}>Crear cuenta</button></p></div>}
            {screen !== "login" && <div className="mt-5 text-center text-sm text-[#647b82]"><button type="button" onClick={() => navigate("login")} className={`inline-flex items-center gap-2 ${textButton}`}><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio de sesión</button></div>}
            {screen === "login" && <p className="mt-5 text-center text-xs leading-5 text-[#71858c]">Al continuar, aceptas nuestra <Link href="/terms" className={textButton}>política de uso</Link> y <Link href="/privacy" className={textButton}>política de privacidad</Link>.</p>}
          </>}
        </div>
      </section>
    </div>
  </main>;
}
