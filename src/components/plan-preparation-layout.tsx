import { Check, CircleAlert, ClipboardList, Dumbbell, LoaderCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  state: "loading" | "ready" | "error" | "review";
  title: string;
  description: string;
  children?: ReactNode;
  details?: ReactNode;
  aside?: ReactNode;
};

export const preparationFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
export const preparationPrimary = `inline-flex min-h-11 items-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] ${preparationFocus}`;
export const preparationSecondary = `border-[#dce7e6] text-[#526e75] hover:border-[#a9cbc5] hover:bg-[#f1f8f6] hover:text-[#173b44] ${preparationFocus}`;

export function PlanPreparationLayout({ state, title, description, children, details, aside }: Props) {
  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dce7e6] pb-5">
        <Link href="/" className={`flex items-center gap-3 rounded-xl ${preparationFocus}`} aria-label="Volver a Atempo Fit"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Tu espacio personal</span></span></Link>
        <p className="text-sm font-semibold text-[#647b82]">Preparación del plan</p>
      </header>
      <div className="mx-auto max-w-4xl py-8 sm:py-12">
        <section className="overflow-hidden rounded-[1.75rem] border border-[#e1e9eb] bg-white shadow-[0_18px_50px_rgba(19,43,57,0.06)]">
          <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10">
            <div className="min-w-0">
              <span className={`grid size-14 place-items-center rounded-2xl ${state === "error" || state === "review" ? "bg-[#fff4e8] text-[#a5652c]" : "bg-[#e7f6f3] text-[#08786f]"}`}>
                {state === "loading" ? <LoaderCircle size={25} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : state === "ready" ? <Check size={25} aria-hidden="true" /> : <CircleAlert size={25} aria-hidden="true" />}
              </span>
              <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">Tu planificación</p>
              <h1 className="mt-3 text-3xl font-semibold leading-[1.08] tracking-[-0.05em] sm:text-4xl">{title}</h1>
              <p className="mt-4 text-sm leading-7 text-[#647b82]" role={state === "loading" ? "status" : state === "error" ? "alert" : undefined}>{description}</p>
              {children}
            </div>
            <div className="rounded-[1.4rem] border border-[#e0efec] bg-[#f1f8f6] p-5 sm:p-6">
              {aside ?? <>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Qué tenemos en cuenta</p>
                <h2 className="mt-2 text-xl font-semibold tracking-tight">Una propuesta para ti</h2>
                <div className="mt-5 space-y-3">
                  <div className="flex gap-3 rounded-xl bg-white p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><ClipboardList size={17} aria-hidden="true" /></span><div><p className="text-sm font-semibold">Tus respuestas</p><p className="mt-1 text-xs leading-5 text-[#647b82]">La información que has indicado para tu planificación.</p></div></div>
                  <div className="flex gap-3 rounded-xl bg-white p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[#466dc0]"><Dumbbell size={17} aria-hidden="true" /></span><div><p className="text-sm font-semibold">Tu plan</p><p className="mt-1 text-xs leading-5 text-[#647b82]">Una propuesta adaptada a los datos disponibles.</p></div></div>
                </div>
              </>}
            </div>
          </div>
          {details && <div className="border-t border-[#e1e9eb] p-6 sm:p-9">{details}</div>}
        </section>
      </div>
    </div>
  </main>;
}
