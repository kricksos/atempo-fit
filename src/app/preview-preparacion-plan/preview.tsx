"use client";

import { ArrowLeft, ArrowRight, Check, CircleAlert, ClipboardList, Dumbbell, LoaderCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const states = [
  { id: "loading", label: "Preparando" },
  { id: "ready", label: "Plan listo" },
  { id: "error", label: "Con incidencia" },
] as const;
type State = (typeof states)[number]["id"];

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

export function PlanPreparationPreview() {
  const [state, setState] = useState<State>("loading");

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div className="rounded-2xl border border-[#f1dfbf] bg-[#fff8ed] px-4 py-3 text-sm leading-6 text-[#765b31]"><strong>Muestra local de diseño.</strong> Cambia entre estados de ejemplo; no crea ni modifica planes.</div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#dce7e6] pb-5">
        <Link href="/" className={`flex items-center gap-3 rounded-xl ${focus}`} aria-label="Volver a Atempo Fit"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Tu espacio personal</span></span></Link>
        <p className="text-sm font-semibold text-[#647b82]">Preparación del plan</p>
      </header>

      <div className="mx-auto max-w-4xl py-8 sm:py-12">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Estados de ejemplo">
          <span className="mr-1 text-xs font-bold uppercase tracking-[0.14em] text-[#71858c]">Ver estado</span>
          {states.map((option) => <button key={option.id} type="button" onClick={() => setState(option.id)} aria-pressed={state === option.id} className={`min-h-10 rounded-full px-4 text-sm font-semibold ${focus} ${state === option.id ? "bg-[#173b44] text-white" : "border border-[#dce7e6] bg-white text-[#526e75] hover:bg-[#f1f8f6]"}`}>{option.label}</button>)}
        </div>

        <section className="mt-6 overflow-hidden rounded-[1.75rem] border border-[#e1e9eb] bg-white shadow-[0_18px_50px_rgba(19,43,57,0.06)]">
          <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10">
            <div>
              <span className={`grid size-14 place-items-center rounded-2xl ${state === "error" ? "bg-[#fff4e8] text-[#a5652c]" : "bg-[#e7f6f3] text-[#08786f]"}`}>
                {state === "loading" ? <LoaderCircle size={25} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : state === "ready" ? <Check size={25} aria-hidden="true" /> : <CircleAlert size={25} aria-hidden="true" />}
              </span>
              <p className="mt-6 text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">Tu planificación</p>
              <h1 className="mt-3 text-3xl font-semibold leading-[1.08] tracking-[-0.05em] sm:text-4xl">{state === "loading" ? "Estamos preparando tu plan." : state === "ready" ? "Tu plan está preparado." : "No hemos podido preparar tu plan."}</h1>
              <p className="mt-4 text-sm leading-7 text-[#647b82]">{state === "loading" ? "Estamos trabajando en una propuesta según tus respuestas. Esta pantalla te mantendrá informado mientras esperamos el resultado." : state === "ready" ? "Tu propuesta está lista para que la consultes y continúes con tu entrenamiento." : "Puedes volver a intentarlo o revisar tus datos antes de continuar."}</p>
              {state === "loading" ? <div className="mt-6 flex items-center gap-3 text-sm font-semibold text-[#08786f]" role="status"><LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> Preparando la propuesta</div> : <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => setState(state === "ready" ? "loading" : "ready")} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] ${focus}`}>{state === "ready" ? "Volver al ejemplo" : "Simular resultado"} <ArrowRight size={16} aria-hidden="true" /></button>
                <button type="button" onClick={() => setState("loading")} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#dce7e6] px-5 text-sm font-semibold text-[#526e75] hover:bg-[#f1f8f6] ${focus}`}><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio</button>
              </div>}
            </div>

            <div className="rounded-[1.4rem] border border-[#e0efec] bg-[#f1f8f6] p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Qué tenemos en cuenta</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Una propuesta para ti</h2>
              <div className="mt-5 space-y-3">
                <div className="flex gap-3 rounded-xl bg-white p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><ClipboardList size={17} aria-hidden="true" /></span><div><p className="text-sm font-semibold">Tus respuestas</p><p className="mt-1 text-xs leading-5 text-[#647b82]">Objetivos y disponibilidad que has indicado.</p></div></div>
                <div className="flex gap-3 rounded-xl bg-white p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[#466dc0]"><Dumbbell size={17} aria-hidden="true" /></span><div><p className="text-sm font-semibold">Tu entrenamiento</p><p className="mt-1 text-xs leading-5 text-[#647b82]">Material y preferencias para preparar la rutina.</p></div></div>
              </div>
              <p className="mt-5 text-xs leading-5 text-[#647b82]">El resultado dependerá de tus respuestas y de la disponibilidad de ejercicios compatibles.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  </main>;
}
