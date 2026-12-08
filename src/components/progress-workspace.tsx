"use client";

import { ArrowLeft, ArrowRight, ChevronRight, Dumbbell, HeartPulse, Plus, Ruler, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import type { ProgressCheckinSummary, ProgressMeasurementSummary } from "@/components/progress-checkin-form";
import { BodyProgress } from "@/components/body-progress";
import { ProgressAnalysis } from "@/components/progress-analysis";
import { TrainingProgress } from "@/components/training-progress";
import type { GoalHistory } from "@/lib/goal-history-server";
import type { AnalysisWeek } from "@/lib/progress-analysis";

type View = "inicio" | "medidas" | "bienestar" | "entrenamiento" | "analisis";
type Measurement = ProgressMeasurementSummary & { id: string };
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const surface = "min-w-0 rounded-[1.5rem] border border-[#e1e7eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6";
const secondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d6e0ef] bg-white px-4 py-2 text-sm font-semibold text-[#375dac] hover:bg-[#f1f5ff] ${focus}`;
const sections = [
  { id: "medidas", title: "Mis medidas", description: "Consulta tus registros y evolución corporal.", icon: Ruler, tone: "bg-[#edf2ff] text-[#375dac]" },
  { id: "bienestar", title: "Mi bienestar", description: "Revisa cómo te has sentido y tu descanso.", icon: HeartPulse, tone: "bg-[#f3eefb] text-[#7550a4]" },
  { id: "entrenamiento", title: "Evolución de entrenamiento", description: "Descubre tus avances, mejores registros y distribución muscular.", icon: Dumbbell, tone: "bg-[#e7f6f3] text-[#08786f]" },
  { id: "analisis", title: "Análisis y ajustes", description: "Pon en contexto tu evolución y revisa opciones.", icon: Sparkles, tone: "bg-[#fff4e8] text-[#a6672a]" },
] as const;
function formatDate(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function Wellness({ checkins, form }: { checkins: ProgressCheckinSummary[]; form: ReactNode }) {
  const [showForm, setShowForm] = useState(false);
  const latest = checkins[0];
  return <div className="space-y-4"><section className={`${surface} flex flex-wrap items-center justify-between gap-4`}><div className="flex items-start gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#f3eefb] text-[#7550a4]"><HeartPulse size={21} aria-hidden="true" /></span><div><h3 className="text-lg font-semibold">Tu bienestar también cuenta</h3><p className="mt-1 text-sm leading-6 text-[#71858c]">Un espacio para registrar cómo te encuentras, más allá de las cifras.</p></div></div><button type="button" onClick={() => setShowForm(!showForm)} aria-expanded={showForm} className={secondary}>{showForm ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{showForm ? "Cerrar revisión" : "Nueva revisión"}</button></section><div hidden={!showForm}>{form}</div>
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]"><section className={surface}><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">Última revisión</p><h3 className="mt-2 text-xl font-semibold">Cómo te has sentido</h3>{latest ? <><p className="mt-1 text-xs text-[#71858c]">{formatDate(latest.checked_in_at)}</p><div className="mt-5 grid grid-cols-2 gap-3">{[{ label: "Energía", value: latest.energy_score }, { label: "Sueño", value: latest.sleep_score }, { label: "Estrés", value: latest.stress_score }, { label: "Molestias musculares", value: latest.soreness_score }].map((item) => <div key={item.label} className="rounded-2xl bg-[#f7f6fc] p-4"><p className="text-xs text-[#71858c]">{item.label}</p><p className="mt-2 text-xl font-semibold">{item.value} <span className="text-sm font-normal text-[#71858c]">/ 5</span></p></div>)}</div><p className="mt-4 text-xs leading-5 text-[#71858c]">En la escala actual de estrés y molestias, 1 indica nada o muy poco y 5 indica mucho. Estas puntuaciones reflejan lo que registraste, no una valoración médica.</p></> : <p className="mt-4 text-sm text-[#71858c]">Aún no has guardado ninguna revisión.</p>}</section>
      <section className={surface}><h3 className="text-lg font-semibold">Revisiones anteriores</h3><p className="mt-1 text-xs text-[#71858c]">Hasta tus 30 revisiones más recientes</p>{checkins.length ? <div className="mt-4 max-h-80 space-y-3 overflow-y-auto">{checkins.map((review) => <div key={review.checked_in_at} className="rounded-2xl border border-[#edf1f2] p-3"><p className="text-sm font-semibold">{formatDate(review.checked_in_at)}</p><p className="mt-1 text-xs text-[#71858c]">Energía {review.energy_score}/5 · Sueño {review.sleep_score}/5 · Estrés {review.stress_score}/5 · Molestias {review.soreness_score}/5</p></div>)}</div> : <p className="mt-4 text-sm text-[#71858c]">Aquí aparecerá tu historial cuando guardes una revisión.</p>}<p className="mt-4 text-xs leading-5 text-[#71858c]">Guardar una revisión no cambia automáticamente tu plan.</p></section></div>
  </div>;
}

export function ProgressWorkspace({ entries, checkins, measurementForm, wellnessForm, analysis, asOf, primaryGoal, targetWeightKg, goalHistory, analysisWeeks, plannedDays }: { entries: Measurement[]; checkins: ProgressCheckinSummary[]; measurementForm: ReactNode; wellnessForm: ReactNode; analysis: ReactNode; asOf: string; primaryGoal: string; targetWeightKg: number | null; goalHistory: GoalHistory; analysisWeeks: AnalysisWeek[] | null; plannedDays: number | null }) {
  const [view, setView] = useState<View>("inicio");
  const current = sections.find((section) => section.id === view);
  return <div className="space-y-5">
    {view === "inicio" && <><section className="relative overflow-hidden rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8"><div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border border-white/10 shadow-[0_0_0_3rem_rgba(255,255,255,0.025),0_0_0_6rem_rgba(255,255,255,0.02)]" /><div className="relative flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b6caff]">Tu evolución</p><h2 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Cada paso cuenta.</h2><p className="mt-3 max-w-lg text-sm leading-6 text-[#d0e3e1]">Tus registros, tu bienestar y tus entrenamientos, en un espacio pensado para ti.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setView("medidas")} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#173b44] ${focus}`}><Plus size={16} aria-hidden="true" /> Mis medidas</button><Link href="/checkin" className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-semibold text-white hover:bg-white/10 ${focus}`}>Actualizar mi plan <ArrowRight size={16} aria-hidden="true" /></Link></div></div></section><div className="pt-2"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Tu espacio</p><h2 className="mt-2 text-2xl font-semibold tracking-tight">¿Qué quieres revisar?</h2><p className="mt-1 text-sm text-[#71858c]">Entra solo en el apartado que necesites.</p></div><div className="grid gap-3 md:grid-cols-2">{sections.map((section) => { const Icon = section.icon; return <button key={section.id} type="button" onClick={() => setView(section.id)} className={`group flex w-full items-start gap-4 rounded-[1.4rem] border border-[#e1e7eb] bg-white p-4 text-left shadow-[0_8px_24px_rgba(20,54,57,0.04)] hover:border-[#b8cbed] sm:p-5 ${focus}`}><span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${section.tone}`}><Icon size={20} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold sm:text-base">{section.title}</span><span className="mt-1 block text-xs leading-5 text-[#71858c] sm:text-sm">{section.description}</span><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#375dac]">Explorar <ArrowRight size={14} aria-hidden="true" /></span></span><ChevronRight size={18} className="shrink-0 text-[#9cafb1] group-hover:text-[#375dac]" aria-hidden="true" /></button>; })}</div></>}
    {view !== "inicio" && view !== "entrenamiento" && current && <><button type="button" onClick={() => setView("inicio")} className={`inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#526e75] hover:text-[#375dac] ${focus}`}><ArrowLeft size={16} aria-hidden="true" /> Volver a Progreso</button><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Tu progreso</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{current.title}</h2><p className="mt-2 text-sm text-[#71858c]">{current.description}</p></div></>}
    <div hidden={view !== "medidas"}><BodyProgress entries={entries} form={measurementForm} asOf={asOf} primaryGoal={primaryGoal} targetWeightKg={targetWeightKg} goalHistory={goalHistory} /></div>
    <div hidden={view !== "bienestar"}><Wellness checkins={checkins} form={wellnessForm} /></div>
    {view === "entrenamiento" && <TrainingProgress onBack={() => setView("inicio")} />}
    <div hidden={view !== "analisis"} className="space-y-4"><ProgressAnalysis weeks={analysisWeeks} plannedDays={plannedDays} checkins={checkins} entries={entries} primaryGoal={primaryGoal} onNavigate={setView} />{analysis}</div>
  </div>;
}
