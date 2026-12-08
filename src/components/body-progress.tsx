"use client";

import { Check, Plus, Ruler, Target, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { measurementsInPeriod, type BodyMeasurement, type BodyPeriod } from "@/lib/body-progress";
import type { GoalHistory } from "@/lib/goal-history-server";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const surface = "min-w-0 rounded-[1.5rem] border border-[#e1e7eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6";
const metrics = [
  { key: "weightKg", label: "Peso", unit: "kg", color: "#375dac", fill: "#edf2ff", border: "#a6bbe7" },
  { key: "waistCm", label: "Cintura", unit: "cm", color: "#08786f", fill: "#e7f6f3", border: "#8bcabd" },
  { key: "armCm", label: "Brazo", unit: "cm", color: "#7550a4", fill: "#f3eefb", border: "#c5b0de" },
  { key: "chestCm", label: "Pecho", unit: "cm", color: "#b6503c", fill: "#fff0ec", border: "#e5b3a5" },
  { key: "thighCm", label: "Muslo", unit: "cm", color: "#996322", fill: "#fff5e3", border: "#e3c28e" },
] as const;
const months = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
type Metric = (typeof metrics)[number];
type Point = { id: string; measuredAt: string; value: number };

function number(value: number) {
  return value.toLocaleString("es-ES", { maximumFractionDigits: 2 });
}

function date(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function pointsFor(entries: BodyMeasurement[], metric: Metric): Point[] {
  return entries.flatMap((entry) => {
    const value = entry[metric.key];
    return value !== null ? [{ id: entry.id, measuredAt: entry.measuredAt, value }] : [];
  });
}

function difference(points: Point[], unit: string) {
  if (points.length < 2) return "Sin comparación";
  const delta = points[points.length - 1].value - points[0].value;
  return delta === 0 ? "Sin cambio" : `${delta > 0 ? "+" : "−"}${number(Math.abs(delta))} ${unit}`;
}

function MeasurementChart({ points, metric }: { points: Point[]; metric: Metric }) {
  const [selectedId, setSelectedId] = useState(points[points.length - 1].id);
  const selected = points.find((point) => point.id === selectedId) ?? points[points.length - 1];
  const min = Math.min(...points.map((point) => point.value));
  const span = Math.max(...points.map((point) => point.value)) - min;
  const positions = points.map((point, index) => ({
    ...point,
    x: points.length === 1 ? 50 : 9 + index * 82 / (points.length - 1),
    y: span ? 80 - (point.value - min) / span * 55 : 50,
  }));
  return <div>
    <div className="mt-5 overflow-x-auto"><div style={{ minWidth: `${Math.max(260, points.length * 90)}px` }}>
      <div className="relative h-44 sm:h-52">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
          <path d="M0 20H100 M0 50H100 M0 80H100" stroke="#e9eef2" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <polyline points={positions.map(({ x, y }) => `${x},${y}`).join(" ")} fill="none" stroke={metric.color} strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
        {positions.map((point) => <div key={point.id}><span aria-hidden="true" style={{ left: `${point.x}%`, top: `calc(${point.y}% - 22px)`, color: metric.color }} className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold">{number(point.value)} {metric.unit}</span><button type="button" onClick={() => setSelectedId(point.id)} aria-pressed={selected.id === point.id} aria-label={`${date(point.measuredAt)}: ${number(point.value)} ${metric.unit}${point.id === "onboarding" ? " · perfil inicial" : ""}`} style={{ left: `${point.x}%`, top: `${point.y}%` }} className={`absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${focus}`}><span style={{ backgroundColor: metric.color, boxShadow: selected.id === point.id ? `0 0 0 4px ${metric.border}` : undefined }} className="size-3 rounded-full border-2 border-white" /></button></div>)}
      </div>
      <div className={`mt-2 flex text-[11px] text-[#71858c] ${points.length === 1 ? "justify-center" : "justify-between"}`}><span>{date(points[0].measuredAt)}</span>{points.length > 1 && <span>{date(points[points.length - 1].measuredAt)}</span>}</div>
    </div></div>
    <div aria-live="polite" style={{ backgroundColor: metric.fill }} className="mt-4 rounded-2xl px-4 py-3"><p className="text-xs font-semibold text-[#526e75]">{date(selected.measuredAt)}{selected.id === "onboarding" ? " · perfil inicial" : ""}</p><p className="mt-1 text-sm font-semibold">{number(selected.value)} {metric.unit}</p></div>
    <p className="mt-3 text-xs leading-5 text-[#71858c]">Toca un punto para consultar su fecha. Los puntos se ordenan por registro, no por el tiempo transcurrido; la escala no empieza necesariamente en cero. Puedes desplazar la gráfica.</p>
  </div>;
}

export function BodyProgress({ entries, form, asOf, primaryGoal, targetWeightKg, goalHistory }: { entries: BodyMeasurement[]; form: ReactNode; asOf: string; primaryGoal: string; targetWeightKg: number | null; goalHistory: GoalHistory }) {
  const [metricKey, setMetricKey] = useState<Metric["key"]>("weightKg");
  const [period, setPeriod] = useState<BodyPeriod>("4semanas");
  const [year, setYear] = useState(asOf.slice(0, 4));
  const [month, setMonth] = useState(asOf.slice(5, 7));
  const [showForm, setShowForm] = useState(false);
  const metric = metrics.find((item) => item.key === metricKey)!;
  const years = [...new Set([asOf.slice(0, 4), ...entries.map((entry) => entry.measuredAt.slice(0, 4))])].sort().reverse();
  const filtered = measurementsInPeriod(entries, period, asOf, year, month);
  const points = pointsFor(filtered, metric);
  const allPoints = pointsFor(entries, metric);
  const weights = pointsFor(filtered, metrics[0]);
  const latestWeight = weights[weights.length - 1];
  const periodLabel = period === "4semanas" ? `Últimas 4 semanas hasta ${date(asOf)}` : period === "mes" ? `${months[Number(month) - 1]} ${year}` : period === "ano" ? year : "Todo el historial";

  return <div className="space-y-4">
    <section className={`${surface} flex flex-wrap items-center justify-between gap-4`}><div className="flex items-start gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#edf2ff] text-[#375dac]"><Ruler size={21} aria-hidden="true" /></span><div><h3 className="text-lg font-semibold">Tus medidas, en un solo lugar</h3><p className="mt-1 text-sm leading-6 text-[#71858c]">Consulta tus registros y compara cómo cambian con el tiempo.</p></div></div><button type="button" onClick={() => setShowForm(!showForm)} aria-expanded={showForm} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d6e0ef] bg-white px-4 py-2 text-sm font-semibold text-[#375dac] ${focus}`}>{showForm ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{showForm ? "Cerrar registro" : "Añadir medición"}</button></section>
    <div hidden={!showForm}>{form}</div>
    <div className={`${surface} flex flex-wrap items-end gap-3`}><div><p className="text-xs font-semibold text-[#526e75]">Periodo de medidas</p><div role="group" aria-label="Periodo de medidas" className="mt-2 flex flex-wrap gap-1">{([{ id: "4semanas", label: "4 semanas" }, { id: "mes", label: "Por mes" }, { id: "ano", label: "Por año" }, { id: "todo", label: "Todo" }] as const).map((option) => <button key={option.id} type="button" aria-pressed={period === option.id} onClick={() => setPeriod(option.id)} className={`min-h-10 rounded-lg px-3 text-xs font-semibold ${period === option.id ? "bg-[#edf2ff] text-[#375dac]" : "text-[#71858c] hover:bg-[#f7f9fa]"} ${focus}`}>{option.label}</button>)}</div></div>
      {period === "mes" && <label className="text-xs font-semibold text-[#526e75]">Mes<select value={month} onChange={(event) => setMonth(event.target.value)} className={`mt-2 block min-h-10 rounded-xl border border-[#dce6e8] bg-white px-3 text-sm ${focus}`}>{months.map((label, index) => <option key={label} value={String(index + 1).padStart(2, "0")}>{label}</option>)}</select></label>}
      {(period === "mes" || period === "ano") && <label className="text-xs font-semibold text-[#526e75]">Año<select value={year} onChange={(event) => setYear(event.target.value)} className={`mt-2 block min-h-10 rounded-xl border border-[#dce6e8] bg-white px-3 text-sm ${focus}`}>{years.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>}<p className="pb-2 text-xs text-[#71858c]">{periodLabel}</p>
    </div>
    <div><h3 className="text-xl font-semibold">Elige una medida y explora</h3><p className="mt-1 text-sm text-[#71858c]">Cambia la gráfica sin salir de esta vista.</p></div>
    <div role="group" aria-label="Seleccionar medida corporal" className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">{metrics.map((item) => {
      const values = pointsFor(filtered, item);
      const selected = item.key === metricKey;
      return <button key={item.key} type="button" aria-pressed={selected} onClick={() => setMetricKey(item.key)} style={{ backgroundColor: item.fill, borderColor: selected ? item.color : item.border }} className={`min-w-0 rounded-2xl border p-3 text-left ${selected ? "ring-2 ring-offset-2" : ""} ${focus}`}><span className="flex items-center justify-between gap-2"><span style={{ color: item.color }} className="text-xs font-bold">{item.label}</span>{selected && <Check size={16} style={{ color: item.color }} aria-hidden="true" />}</span><span className="mt-3 block text-xl font-semibold">{values.length ? <>{number(values[values.length - 1].value)} <span className="text-xs font-normal text-[#647b82]">{item.unit}</span></> : <span className="text-sm text-[#647b82]">Sin registros</span>}</span><span className="mt-1 block text-[11px] leading-5 text-[#526e75]">{values.length ? difference(values, item.unit) : "Este periodo"}<span className="block text-[#71858c]">{selected ? "Viendo gráfica" : "Ver gráfica"}</span></span></button>;
    })}</div>
    <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      <section className={surface}><div className="flex flex-wrap items-start justify-between gap-3"><div><p style={{ color: metric.color }} className="text-xs font-bold uppercase tracking-[0.14em]">Tu gráfica · {periodLabel}</p><h3 className="mt-2 text-xl font-semibold">Evolución de {metric.label.toLowerCase()}</h3></div>{points.length > 0 && <span style={{ color: metric.color, backgroundColor: metric.fill }} className="rounded-full px-3 py-1.5 text-xs font-semibold">{difference(points, metric.unit)}{points.length > 1 ? " en este periodo" : ""}</span>}</div>
        {points.length ? <><MeasurementChart key={`${metricKey}-${period}-${year}-${month}`} points={points} metric={metric} /><details className="mt-4"><summary className={`cursor-pointer text-sm font-semibold text-[#375dac] ${focus}`}>Ver registros del periodo</summary><div className="mt-3 max-h-80 divide-y divide-[#edf1f2] overflow-y-auto">{[...points].reverse().map((point) => <div key={point.id} className="flex items-center justify-between gap-3 py-3"><span className="text-sm text-[#526e75]">{date(point.measuredAt)}{point.id === "onboarding" ? " · perfil inicial" : ""}</span><span className="text-sm font-semibold">{number(point.value)} {metric.unit}</span></div>)}</div></details></> : <p role="status" className="mt-5 rounded-2xl bg-[#f7f9fc] p-4 text-sm leading-6 text-[#71858c]">No hay registros de {metric.label.toLowerCase()} en este periodo. Prueba otro periodo o añade una medición.</p>}
        {points.length < 2 && allPoints.length > points.length && <p className="mt-4 rounded-2xl bg-[#edf2ff] p-4 text-sm leading-6 text-[#526e75]">Tienes más registros de {metric.label.toLowerCase()} en otras fechas.{" "}<button type="button" onClick={() => setPeriod("todo")} className={`font-semibold text-[#375dac] underline ${focus}`}>Ver todo el historial</button></p>}
      </section>
      <section className={surface}><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f3eefb] text-[#7550a4]"><Target size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">El contexto importa</p><h3 className="mt-2 text-xl font-semibold">Tu objetivo actual</h3></div></div><p className="mt-4 text-sm leading-6 text-[#526e75]">{primaryGoal || "Aún no tienes un objetivo definido."}{targetWeightKg !== null ? ` · Peso objetivo: ${number(targetWeightKg)} kg.` : ""}</p><div className="mt-4 rounded-2xl bg-[#f8f6fc] p-4"><p className="text-xs font-semibold text-[#7550a4]">Un mensaje para ti</p><p className="mt-2 text-sm leading-6 text-[#526e75]">{!latestWeight ? "En este periodo no hay peso registrado. Cada persona avanza a su ritmo." : targetWeightKg === null ? "Cada registro forma parte de tu recorrido. ¡Sigue a tu ritmo!" : latestWeight.value === targetWeightKg ? `El registro del ${date(latestWeight.measuredAt)} coincide con tu peso objetivo actual. ¡Sigue a tu ritmo!` : `El registro del ${date(latestWeight.measuredAt)} está a ${number(Math.abs(latestWeight.value - targetWeightKg))} kg de tu peso objetivo actual. Una medición no cuenta toda la historia.`}</p></div><p className="mt-3 text-xs leading-5 text-[#71858c]">El objetivo mostrado es el actual, aunque consultes registros anteriores. Las medidas no indican por sí solas cambios de grasa o músculo.</p></section>
    </div>
    <section className={surface}><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a6672a]">Objetivos y etapas</p><h3 className="mt-2 text-xl font-semibold">Tu historia, con contexto</h3>
      {!goalHistory.available ? <p role="status" className="mt-3 text-sm leading-6 text-[#71858c]">El historial de objetivos aún no está disponible: falta configurar su registro en la base de datos.</p> : goalHistory.entries.length <= 1 ? <p className="mt-3 text-sm leading-6 text-[#71858c]">Aún no hay objetivos anteriores registrados. Los cambios se guardarán a partir del inicio de este seguimiento.</p> : <div className="mt-4 space-y-2">{goalHistory.entries.map((entry, index) => <div key={entry.id} className="rounded-2xl border border-[#e5ebee] p-4"><p className="text-sm font-semibold">{entry.primary_goal}</p><p className="mt-1 text-xs leading-5 text-[#71858c]">{index === 0 ? "Registro más reciente" : "Registro anterior"} · {date(entry.recorded_at)}{entry.target_weight_kg !== null ? ` · Peso objetivo: ${number(entry.target_weight_kg)} kg` : ""}</p>{entry.is_baseline && <p className="mt-2 text-xs leading-5 text-[#71858c]">Objetivo conocido al activar el historial; su fecha de inicio real no está registrada.</p>}</div>)}</div>}
      {goalHistory.available && <p className="mt-3 text-xs leading-5 text-[#71858c]">El historial comienza al activar esta función y no reconstruye objetivos anteriores. Selecciona un mes o año para consultar tus medidas de ese periodo.</p>}
    </section>
  </div>;
}
