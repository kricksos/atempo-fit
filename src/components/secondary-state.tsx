import { ArrowRight, ClipboardList, Dumbbell, LockKeyhole, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export const secondaryStates = {
  session: { label: "Tu espacio personal", title: "Necesitas iniciar sesión", description: "Accede a tu cuenta para continuar con tu plan y consultar tu progreso.", action: "Ir al acceso", href: "/login", icon: LockKeyhole },
  profile: { label: "Tu planificación", title: "Completa primero tu perfil inicial", description: "Necesitamos tu perfil para revisar tu plan. Puedes volver al panel para continuar.", action: "Volver al panel", href: "/dashboard", icon: ClipboardList },
  profileRecovery: { label: "Completa tu cuenta", title: "Tu cuestionario todavía no se ha guardado", description: "No se ha podido terminar de preparar tu perfil. Repite el cuestionario; conservaremos tu cuenta y volveremos a intentarlo.", action: "Repetir cuestionario", href: "/onboarding?restart=1", icon: ClipboardList },
  workout: { label: "Tu entrenamiento", title: "Este entrenamiento no tiene ejercicios", description: "Revisa tu rutina antes de comenzar.", action: "Volver al dashboard", href: "/dashboard", icon: Dumbbell },
} as const;

export type SecondaryStateKind = keyof typeof secondaryStates;
export const secondaryStateActionClass = "mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#173b44] px-5 py-3 text-sm font-semibold text-white hover:bg-[#24535a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08786f]";

export function SecondaryStateLayout({ kind, action, intro, notice }: { kind: SecondaryStateKind; action: ReactNode; intro?: ReactNode; notice?: ReactNode }) {
  const state = secondaryStates[kind];
  const Icon = state.icon;
  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-5xl">
      {intro}
      <header className="mt-6 flex items-center gap-3 border-b border-[#d6e5e2] pb-5">
        <span className="grid size-11 place-items-center rounded-2xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={20} aria-hidden="true" /></span>
        <div><p className="text-lg font-bold leading-tight tracking-tight">Atempo <span className="font-medium text-[#5e7d79]">Fit</span></p><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79]">{state.label}</p></div>
      </header>
      <section className="mx-auto my-12 max-w-xl rounded-[1.75rem] border border-[#e1e9eb] bg-white p-6 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:my-20 sm:p-9">
        <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><Icon size={22} aria-hidden="true" /></span>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">{state.label}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">{state.title}</h1>
        <p className="mt-4 text-sm leading-6 text-[#647b82]">{state.description}</p>
        {action}
        {notice}
      </section>
    </div>
  </main>;
}

export function SecondaryState({ kind }: { kind: SecondaryStateKind }) {
  const state = secondaryStates[kind];
  return <SecondaryStateLayout kind={kind} action={<Link href={state.href} className={secondaryStateActionClass}>{state.action} <ArrowRight size={16} aria-hidden="true" /></Link>} />;
}
