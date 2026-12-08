"use client";

import { Apple, Check, Dumbbell, Flame, LineChart, Sparkles, Target, Trophy } from "lucide-react";
import { useState } from "react";

import type { GamificationSummary } from "@/components/account-status";
import type { AchievementCategory } from "@/features/gamification/xp";

const categories: Record<AchievementCategory, { label: string; icon: typeof Dumbbell; color: string }> = {
  entrenamiento: { label: "Entrenamiento", icon: Dumbbell, color: "bg-[#e7f6f3] text-[#08786f]" },
  nutrición: { label: "Nutrición", icon: Apple, color: "bg-[#fff0eb] text-[#a95139]" },
  seguimiento: { label: "Seguimiento", icon: LineChart, color: "bg-[#edf2ff] text-[#375dac]" },
  constancia: { label: "Constancia", icon: Flame, color: "bg-[#f3eefb] text-[#7550a4]" },
  objetivos: { label: "Objetivos", icon: Target, color: "bg-[#fff4e5] text-[#a96c27]" },
  progreso: { label: "Progreso", icon: LineChart, color: "bg-[#eff7ef] text-[#4c7652]" },
};

type Status = "todos" | "conseguidos" | "pendientes";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const trackingOrder = ["first_measurement", "track_week", "track_habit", "track_month"];

export function AchievementsWorkspace({ summary }: { summary: GamificationSummary }) {
  const [status, setStatus] = useState<Status>("todos");
  const [category, setCategory] = useState<AchievementCategory | "todos">("todos");
  const unlocked = summary.achievements.filter((item) => item.unlocked).length;
  const groups = (Object.keys(categories) as AchievementCategory[]).filter((key) => category === "todos" || category === key).map((key) => {
    const all = summary.achievements.filter((item) => item.category === key);
    if (key === "seguimiento") {
      all.sort((a, b) => {
        const indexA = trackingOrder.indexOf(a.id);
        const indexB = trackingOrder.indexOf(b.id);
        return (indexA === -1 ? trackingOrder.length : indexA) - (indexB === -1 ? trackingOrder.length : indexB);
      });
    }
    return {
      key,
      all,
      visible: all.filter((item) => status === "todos" || (status === "conseguidos" ? item.unlocked : !item.unlocked)),
    };
  }).filter((group) => group.visible.length > 0);
  const visibleCount = groups.reduce((count, group) => count + group.visible.length, 0);
  return <>
      <header className="mt-7 flex flex-wrap items-end justify-between gap-4">
        <div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#375dac]"><Sparkles size={15} aria-hidden="true" /> Tu progreso</p><h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em] sm:text-5xl">Cada paso cuenta.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-[#667d88]">Tus logros reúnen pequeños momentos de tu recorrido, a tu ritmo.</p></div>
        <span className="rounded-full border border-[#dce5f9] bg-white px-4 py-2 text-xs font-semibold text-[#526e8d]">Tus logros</span>
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <section className="rounded-3xl border border-[#dce5f9] bg-[#f2f6ff] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#526e8d]">Tu nivel</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#233e79]">Nivel {summary.level}</h2><p className="mt-1 text-sm text-[#526e8d]">{summary.xp} XP en total</p></div><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-[#375dac]"><Sparkles size={22} aria-hidden="true" /></span></div>
          <div className="mt-5 flex flex-wrap justify-between gap-2 text-xs font-semibold text-[#526e8d]"><span>{summary.isMaxLevel ? "Nivel máximo" : `Progreso al nivel ${summary.level + 1}`}</span><span>{summary.isMaxLevel ? `${summary.xp} XP` : `${summary.xpIntoLevel} / ${summary.xpForNextLevel} XP`}</span></div>
          <div role="progressbar" aria-label={summary.isMaxLevel ? "Nivel máximo alcanzado" : `Progreso al nivel ${summary.level + 1}`} aria-valuenow={summary.progressPercent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#dce5f6]"><div className="h-full rounded-full bg-[#5277c6]" style={{ width: `${summary.progressPercent}%` }} /></div>
        </section>
        <section aria-label="Resumen de logros" className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl border border-[#e6edf1] bg-white p-4"><Trophy size={20} className="text-[#b77b35]" aria-hidden="true" /><p className="mt-3 text-xs font-semibold text-[#71858c]">Logros conseguidos</p><p className="mt-1 text-2xl font-semibold">{unlocked} <span className="text-sm font-normal text-[#71858c]">/ {summary.achievements.length}</span></p></div>
          <div className="rounded-3xl border border-[#e8e5f1] bg-[#f8f6fc] p-4"><Target size={20} className="text-[#7550a4]" aria-hidden="true" /><p className="mt-3 text-xs font-semibold text-[#71858c]">Actividad semanal</p><p className="mt-1 text-2xl font-semibold">{summary.weeklyGoal.activeDays} <span className="text-sm font-normal text-[#71858c]">/ {summary.weeklyGoal.targetDays} días</span></p><p className="mt-1 text-xs text-[#71858c]">{summary.weeklyGoal.completed ? "Objetivo cumplido" : "Días activos"}</p></div>
          <div className="col-span-2 rounded-3xl border border-[#e6edf1] bg-white p-4"><p className="flex items-center gap-2 text-sm font-semibold"><Flame size={18} className="text-[#c27f36]" aria-hidden="true" /> Tu constancia</p><p className="mt-2 text-sm text-[#526e75]">Racha actual: <strong>{summary.currentStreak} días</strong> · Mejor racha: <strong>{summary.bestStreak} días</strong></p><p className="mt-2 text-xs leading-5 text-[#71858c]">Incluye días con entrenamientos completados, mediciones o actividad de nutrición. Descansar también forma parte del camino.</p></div>
        </section>
      </div>

      <section className="mt-5 rounded-3xl border border-[#e1e7eb] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Tus logros</h2><p className="mt-1 text-sm text-[#71858c]">Explora cada grupo y sus hitos, conseguidos y pendientes.</p></div><span aria-live="polite" className="text-xs font-semibold text-[#71858c]">{visibleCount} {visibleCount === 1 ? "logro" : "logros"}</span></div>
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">{([{ value: "todos", label: "Todos" }, { value: "conseguidos", label: "Conseguidos" }, { value: "pendientes", label: "Pendientes" }] as const).map((option) => <button key={option.value} type="button" aria-pressed={status === option.value} onClick={() => setStatus(option.value)} className={`min-h-11 rounded-full border px-4 text-xs font-semibold ${status === option.value ? "border-[#375dac] bg-[#edf2ff] text-[#375dac]" : "border-[#dfe7ea] text-[#526e75] hover:bg-[#f7f9fa]"} ${focus}`}>{option.label}</button>)}</div>
          <label className="text-xs font-semibold text-[#526e75]">Categoría<select value={category} onChange={(event) => setCategory(event.target.value as AchievementCategory | "todos")} className={`mt-1 block min-h-11 w-full rounded-xl border border-[#dfe7ea] bg-white px-3 text-sm text-[#173b44] sm:w-48 ${focus}`}><option value="todos">Todas</option>{(Object.keys(categories) as AchievementCategory[]).map((key) => <option key={key} value={key}>{categories[key].label}</option>)}</select></label>
        </div>
        <div className="mt-5 space-y-3">
          {groups.map((group) => {
            const meta = categories[group.key];
            const Icon = meta.icon;
            const achieved = group.all.filter((item) => item.unlocked).length;
            return <details key={group.key} open className="group rounded-2xl border border-[#e1e9e9] bg-[#fafcfc]">
              <summary className={`flex min-h-16 cursor-pointer list-none flex-wrap items-center gap-3 rounded-2xl p-4 [&::-webkit-details-marker]:hidden ${focus}`}>
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${meta.color}`}><Icon size={18} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{meta.label}</span><span className="mt-1 block text-xs text-[#71858c]">{achieved} de {group.all.length} conseguidos</span></span>
                <span aria-hidden="true" className="text-xs font-semibold text-[#526e75] group-open:hidden">Abrir +</span><span aria-hidden="true" className="text-xs font-semibold text-[#526e75] hidden group-open:inline">Cerrar −</span>
              </summary>
              <div className="grid gap-3 border-t border-[#e6eeee] p-4 md:grid-cols-2 xl:grid-cols-3">
                {group.visible.map((achievement) => <article key={achievement.id} className={`flex min-w-0 items-start gap-3 rounded-2xl border p-4 ${achievement.unlocked ? "border-[#d7e9e1] bg-[#f7fcf9]" : "border-[#e8edef] bg-white"}`}>
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${meta.color}`}><Icon size={18} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold">{achievement.title}</h3><p className={`mt-2 flex items-center gap-1 text-xs font-semibold ${achievement.unlocked ? "text-[#34785f]" : "text-[#71858c]"}`}>{achievement.unlocked ? <><Check size={14} aria-hidden="true" /> Conseguido</> : "Pendiente"} · {achievement.xp} XP</p></div>
                </article>)}
              </div>
            </details>;
          })}
        </div>
        {visibleCount === 0 && <p className="mt-5 rounded-2xl border border-dashed border-[#dbe5e7] bg-[#f7f9fa] p-5 text-sm text-[#71858c]">No hay logros con estos filtros.</p>}
        <p className="mt-5 text-xs leading-5 text-[#71858c]">Los logros de peso reflejan cambios absolutos entre registros; no evalúan la salud ni la composición corporal.</p>
      </section>
  </>;
}
