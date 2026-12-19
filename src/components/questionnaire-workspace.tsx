import { ArrowLeft, ArrowRight, Check, LoaderCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export const questionnaireFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
export const questionnairePrimary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] disabled:cursor-not-allowed disabled:opacity-40 ${questionnaireFocus}`;
export const questionnaireSecondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d6e5e2] bg-white px-5 text-sm font-semibold text-[#315d5a] hover:bg-[#f1f8f6] disabled:cursor-not-allowed disabled:opacity-40 ${questionnaireFocus}`;

export function QuestionnaireShell({ badge, note, children }: { badge: string; note?: ReactNode; children: ReactNode }) {
  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-5xl">
      {note}
      <header className={`${note ? "mt-5 " : ""}flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5`}>
        <Link href="/" className={`flex items-center gap-3 rounded-xl ${questionnaireFocus}`} aria-label="Volver a Atempo Fit"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Tu espacio personal</span></span></Link>
        <span className="rounded-full border border-[#dce8e7] bg-white px-4 py-2 text-xs font-semibold text-[#526e75]">{badge}</span>
      </header>
      {children}
    </div>
  </main>;
}

export function QuestionnaireOption({ label, selected, onSelect, description, recommended = false }: { label: string; selected: boolean; onSelect: () => void; description?: string; recommended?: boolean }) {
  return <button type="button" aria-pressed={selected} onClick={onSelect} className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-4 text-left transition-colors ${selected ? "border-[#08786f] bg-[#eef9f6] text-[#173b44]" : "border-[#e1e9eb] bg-white text-[#31505a] hover:border-[#9dc9bf]"} ${questionnaireFocus}`}><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 text-sm font-semibold">{label}{recommended && <span className="rounded-full bg-[#d7f0e5] px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#08786f]">Recomendado</span>}</span>{description && <span className="mt-1 block text-xs leading-5 text-[#71858c]">{description}</span>}</span><span className={`grid size-6 shrink-0 place-items-center rounded-full border ${selected ? "border-[#08786f] bg-[#08786f] text-white" : "border-[#cbdcda]"}`}>{selected && <Check size={15} aria-hidden="true" />}</span></button>;
}

export function QuestionnaireStep({ category, title, description, progress, children, onBack, onNext, backDisabled, nextDisabled, saving = false, preview = false, nextLabel = "Siguiente", status }: {
  category: string; title: string; description: string; progress: number; children: ReactNode;
  onBack: () => void; onNext: () => void; backDisabled: boolean; nextDisabled: boolean;
  saving?: boolean; preview?: boolean; nextLabel?: string; status?: ReactNode;
}) {
  return <section className="grid gap-5 py-8 lg:grid-cols-[minmax(0,1fr)_15rem]">
    <div className="min-w-0 rounded-[1.75rem] border border-[#e1e9eb] bg-white p-5 shadow-[0_18px_50px_rgba(19,43,57,0.05)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">{category}</p><span className="text-xs font-semibold text-[#71858c]">{progress}% {preview ? "de la muestra" : "completado"}</span></div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#e7efed]" role="progressbar" aria-label={preview ? "Progreso de la muestra" : "Progreso del cuestionario"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className="h-full rounded-full bg-[#08786f] transition-[width]" style={{ width: `${progress}%` }} /></div>
      <h1 className="mt-7 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-[#647b82]">{description}</p>
      {children}
      {status}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf2f1] pt-5"><button type="button" disabled={backDisabled} onClick={onBack} className={questionnaireSecondary}><ArrowLeft size={16} aria-hidden="true" /> Anterior</button><button type="button" disabled={nextDisabled} onClick={onNext} className={questionnairePrimary}>{saving ? <LoaderCircle size={17} className="animate-spin" aria-label="Guardando" /> : <>{nextLabel} <ArrowRight size={16} aria-hidden="true" /></>}</button></div>
    </div>
    <aside className="h-fit rounded-[1.5rem] border border-[#d9eae5] bg-[#eef8f5] p-5"><span className="grid size-10 place-items-center rounded-xl bg-white text-[#08786f]"><Sparkles size={18} aria-hidden="true" /></span><h2 className="mt-4 text-sm font-semibold">A tu ritmo</h2><p className="mt-2 text-sm leading-6 text-[#647b82]">Una pregunta cada vez, con contexto y la posibilidad de volver atrás.</p>{preview && <p className="mt-3 text-xs leading-5 text-[#71858c]">El progreso mostrado corresponde únicamente a esta muestra, no al cuestionario completo.</p>}</aside>
  </section>;
}
