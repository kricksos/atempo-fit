"use client";

import { ArrowRight, Dumbbell, HeartPulse, Lightbulb, Ruler, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { ProgressCheckinSummary } from "@/components/progress-checkin-form";
import type { BodyMeasurement } from "@/lib/body-progress";
import type { AnalysisWeek } from "@/lib/progress-analysis";

type Detail = "medidas" | "bienestar" | "entrenamiento";
type Choice = "revisar" | "mantener" | "despues";

const card = "min-w-0 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const action = `inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#375dac] hover:text-[#254685] ${focus}`;

function date(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function lastDay(end: string) {
  const day = new Date(`${end}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

export function ProgressAnalysis({ weeks, plannedDays, checkins, entries, primaryGoal, onNavigate }: {
  weeks: AnalysisWeek[] | null;
  plannedDays: number | null;
  checkins: ProgressCheckinSummary[];
  entries: BodyMeasurement[];
  primaryGoal: string;
  onNavigate: (view: Detail) => void;
}) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const latestReviews = [...checkins].sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at)).slice(0, 2);
  const latestMeasurements = entries.filter((entry) => entry.id !== "onboarding").sort((a, b) => b.measuredAt.localeCompare(a.measuredAt)).slice(0, 2);
  const sessions = weeks?.reduce((total, week) => total + week.sessions, 0) ?? 0;
  const weeksBelowCurrentDays = plannedDays !== null && plannedDays > 0
    ? weeks?.filter((week) => week.sessions > 0 && week.sessions < plannedDays).length ?? 0
    : 0;

  return <div className="space-y-4">
    <section className="rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b6caff]">Tu análisis</p>
      <h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">Tu plan, en la vida real.</h3>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-[#d0e3e1]">Consulta tus registros y valora si tu plan sigue encajando contigo.</p>
      <p className="mt-5 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm leading-6 text-[#e1efed]"><Lightbulb size={18} className="mt-0.5 shrink-0 text-[#a6eee0]" aria-hidden="true" /> Estas observaciones son puntos de partida, no diagnósticos. Consultarlas no modifica tu plan.</p>
    </section>

    <section className={card}>
      <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><Dumbbell size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Rutina y disponibilidad</p><h3 className="mt-2 text-xl font-semibold">¿Tus días de entrenamiento siguen encajando?</h3></div></div>
      {weeks === null ? <p role="status" className="mt-4 text-sm text-[#9a523a]">No hemos podido cargar las sesiones para este análisis. Vuelve a intentarlo más tarde.</p> : <>
        <p className="mt-4 text-sm leading-6 text-[#526e75]">{sessions ? `Has registrado ${sessions} ${sessions === 1 ? "sesión completada" : "sesiones completadas"} en las últimas 3 semanas completas.` : "No hay sesiones completadas registradas en las últimas 3 semanas completas."} {plannedDays !== null ? `Actualmente tienes configurados ${plannedDays} días de entrenamiento por semana.` : "No hay una disponibilidad semanal configurada actualmente."}</p>
        {weeksBelowCurrentDays >= 2 && <div className="mt-4 rounded-2xl bg-[#f4f9f7] p-4"><p className="text-sm leading-6 text-[#526e75]">En {weeksBelowCurrentDays} de esas semanas registraste menos sesiones que los días configurados actualmente. Si tu disponibilidad ha cambiado, puedes valorar revisar tu rutina; no sabemos si registraste todas las sesiones ni si tu disponibilidad era la misma entonces.</p></div>}
        <details className="mt-3"><summary className={`cursor-pointer ${action}`}>Ver los datos</summary><div className="mt-2 grid gap-2 sm:grid-cols-3">{weeks.map((week) => <div key={week.start} className="rounded-xl bg-[#f4f9f7] p-3"><p className="text-xs leading-5 text-[#71858c]">{date(week.start)} – {date(lastDay(week.end))}</p><p className="mt-1 text-lg font-semibold">{week.sessions} <span className="text-xs font-normal text-[#71858c]">{week.sessions === 1 ? "sesión" : "sesiones"}</span></p></div>)}</div><p className="mt-3 text-xs leading-5 text-[#71858c]">Semanas de lunes a domingo en UTC. Se cuentan todas las sesiones completadas registradas, aunque pertenezcan a otra rutina. Una sesión sin registrar no significa que no hayas entrenado. La disponibilidad mostrada es la actual y puede haber sido distinta en esas semanas.</p></details>
        <details className="mt-3"><summary className={`cursor-pointer ${action}`}>Revisar mis opciones</summary><div className="mt-2 rounded-2xl bg-[#f4f9f7] p-4"><p className="text-sm font-semibold">¿Cómo ves tus próximos días?</p><div role="group" aria-label="Opciones de disponibilidad" className="mt-3 grid gap-2 sm:grid-cols-3">{([{ id: "revisar", label: "Revisar mis días" }, { id: "mantener", label: "Mantener mi rutina" }, { id: "despues", label: "Decidir más adelante" }] as const).map((item) => <button key={item.id} type="button" aria-pressed={choice === item.id} onClick={() => setChoice(item.id)} className={`rounded-xl border p-3 text-left text-sm font-semibold ${choice === item.id ? "border-[#78b9a9] bg-[#edf8f4]" : "border-[#e2ece9] bg-white"} ${focus}`}>{item.label}</button>)}</div>{choice && <div aria-live="polite" className="mt-3 rounded-xl bg-white p-4 text-sm text-[#526e75]">{choice === "revisar" ? <>Puedes revisar tu disponibilidad y una propuesta antes de confirmar cualquier cambio. <Link href="/checkin?mode=workout" className="font-semibold text-[#375dac] underline">Revisar entrenamiento</Link></> : choice === "mantener" ? "Puedes mantener tu rutina actual y volver a revisar tus registros más adelante." : "Puedes revisar tu horario y decidirlo más adelante."}</div>}</div></details>
      </>}
      <button type="button" onClick={() => onNavigate("entrenamiento")} className={`mt-2 ${action}`}>Ver evolución de entrenamiento <ArrowRight size={16} aria-hidden="true" /></button>
    </section>

    <section className={card}>
      <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f3eefb] text-[#7550a4]"><HeartPulse size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">Bienestar</p><h3 className="mt-2 text-xl font-semibold">Un vistazo a cómo te has sentido</h3></div></div>
      {latestReviews.length === 0 ? <p className="mt-4 text-sm leading-6 text-[#526e75]">Todavía no hay revisiones de bienestar registradas.</p> : <><p className="mt-4 text-sm leading-6 text-[#526e75]">{latestReviews.length === 1 ? "Solo hay una revisión; aún no se puede comparar con otra." : `En la revisión del ${date(latestReviews[0].checked_in_at)} valoraste tu sueño con ${latestReviews[0].sleep_score}/5; en la anterior, del ${date(latestReviews[1].checked_in_at)}, con ${latestReviews[1].sleep_score}/5.`}</p><details className="mt-2"><summary className={`cursor-pointer ${action}`}>Ver los datos</summary><div className="mt-2 grid gap-2 sm:grid-cols-2">{latestReviews.map((review) => <div key={review.checked_in_at} className="rounded-xl bg-[#f8f6fc] p-3"><p className="text-xs font-semibold text-[#7550a4]">{date(review.checked_in_at)}</p><p className="mt-2 text-sm text-[#526e75]">Sueño {review.sleep_score}/5 · Energía {review.energy_score}/5</p></div>)}</div></details></>}
      <p className="mt-3 text-xs leading-5 text-[#71858c]">Son puntuaciones personales: una diferencia entre revisiones no explica su causa ni indica por sí sola que debas cambiar tu plan. Ante molestias o dudas de salud, consulta con un profesional.</p>
      <button type="button" onClick={() => onNavigate("bienestar")} className={`mt-2 ${action}`}>Abrir mi bienestar <ArrowRight size={16} aria-hidden="true" /></button>
    </section>

    <section className={card}>
      <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#edf2ff] text-[#375dac]"><Ruler size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Medidas y objetivo</p><h3 className="mt-2 text-xl font-semibold">Tu recorrido, con contexto</h3></div></div>
      <p className="mt-4 text-sm leading-6 text-[#526e75]">Objetivo actual: {primaryGoal.trim() || "sin definir"}.</p>
      {latestMeasurements.length === 0 ? <p className="mt-2 text-sm text-[#71858c]">Todavía no hay medidas registradas.</p> : <><div className="mt-3 grid gap-2 sm:grid-cols-2">{latestMeasurements.map((entry) => <div key={entry.id} className="rounded-xl bg-[#f4f7ff] p-3"><p className="text-xs text-[#71858c]">{date(entry.measuredAt)}</p><p className="mt-1 text-sm font-semibold">{entry.weightKg.toLocaleString("es-ES", { maximumFractionDigits: 2 })} kg</p></div>)}</div>{latestMeasurements.length === 1 && <p className="mt-3 text-xs text-[#71858c]">Solo hay un registro; aún no se puede comparar con otro.</p>}</>}
      <p className="mt-3 text-xs leading-5 text-[#71858c]">El objetivo mostrado es el actual y puede no coincidir con el de registros anteriores. El peso por sí solo no indica cambios de grasa o músculo.</p>
      <button type="button" onClick={() => onNavigate("medidas")} className={`mt-2 ${action}`}>Abrir mis medidas <ArrowRight size={16} aria-hidden="true" /></button>
    </section>

    <section className="rounded-[1.5rem] border border-[#eedfca] bg-[#fffaf3] p-5 sm:p-6"><div className="flex items-start gap-3"><Sparkles size={20} className="mt-0.5 shrink-0 text-[#a6672a]" aria-hidden="true" /><div><h3 className="text-lg font-semibold">Tu decisión, siempre</h3><p className="mt-2 text-sm leading-6 text-[#71858c]">Puedes consultar los datos, mantener lo que haces o revisar tu plan. Los registros pueden estar incompletos y no permiten deducir causas.</p></div></div></section>
  </div>;
}
