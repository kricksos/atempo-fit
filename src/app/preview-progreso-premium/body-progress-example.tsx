"use client";

import { ArrowRight, Check, ChevronDown, History, Plus, Ruler, Sparkles, Target } from "lucide-react";
import { useState } from "react";

type Phase = "actual" | "anterior";
type Measure = "peso" | "cintura" | "brazo" | "pecho" | "muslo";
type Goal = "mantenimiento" | "fuerza";
type Period = "4semanas" | "mes" | "ano";
type RecordPoint = { date: string; value: number };

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const card = "min-w-0 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6";
const link = `inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#375dac] hover:text-[#254685] ${focus}`;
const secondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d6e0ef] bg-white px-4 text-sm font-semibold text-[#375dac] hover:bg-[#f1f5ff] ${focus}`;

const measures = {
  peso: { label: "Peso", unit: "kg", actual: [73.1, 73.2, 73, 73.1, 72.9, 72.8, 72.3], anterior: [75.4, 74.9, 74, 73.5, 73.3, 73.1], color: "#375dac", fill: "#edf2ff", border: "#a6bbe7" },
  cintura: { label: "Cintura", unit: "cm", actual: [82, 82, 82, 82, 81.5, 81, 80], anterior: [85, 84, 83, 82.6, 82.3, 82], color: "#08786f", fill: "#e7f6f3", border: "#8bcabd" },
  brazo: { label: "Brazo", unit: "cm", actual: [32, 32, 32, 32, 32, 32.2, 32.5], anterior: [32.5, 32.3, 32.1, 32, 32, 32], color: "#7550a4", fill: "#f3eefb", border: "#c5b0de" },
  pecho: { label: "Pecho", unit: "cm", actual: [96, 96, 96, 96, 96, 96, 96], anterior: [98, 97, 96, 96, 96, 96], color: "#b6503c", fill: "#fff0ec", border: "#e5b3a5" },
  muslo: { label: "Muslo", unit: "cm", actual: [54, 54, 54, 54, 54.2, 54.2, 54.5], anterior: [54.5, 54.4, 54.2, 54.1, 54, 54], color: "#996322", fill: "#fff5e3", border: "#e3c28e" },
} as const;
const measureIds = ["peso", "cintura", "brazo", "pecho", "muslo"] as const;
const dates = {
  actual: ["2026-09-01", "2026-09-15", "2026-10-15", "2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24"],
  anterior: ["2025-11-03", "2026-03-10", "2026-06-14", "2026-08-03", "2026-08-17", "2026-09-01"],
} as const;
const months = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function dateLabel(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function recordsFor(measure: Measure, phase: Phase, period: Period, year: string, month: string): RecordPoint[] {
  const phaseDates = dates[phase];
  const values = measures[measure][phase];
  const end = Date.parse(`${phaseDates[phaseDates.length - 1]}T00:00:00Z`);
  return phaseDates.map((date, index) => ({ date, value: values[index] })).filter(({ date }) => {
    if (period === "mes") return date.startsWith(`${year}-${month}-`);
    if (period === "ano") return date.startsWith(`${year}-`);
    return Date.parse(`${date}T00:00:00Z`) >= end - 27 * 24 * 60 * 60 * 1000;
  });
}

function number(value: number) {
  return value.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function change(values: readonly number[], unit: string) {
  if (values.length < 2) return "Sin comparación";
  const difference = values[values.length - 1] - values[0];
  return difference === 0 ? "Sin cambio" : `${difference > 0 ? "+" : "−"}${number(Math.abs(difference))} ${unit}`;
}

function pointsFor(values: readonly number[], left: number, width: number, top: number, height: number) {
  const minimum = Math.min(...values);
  const span = Math.max(...values) - minimum;
  return values.map((value, index) => ({
    x: values.length === 1 ? left + width / 2 : left + index * width / (values.length - 1),
    y: span ? top + height - (value - minimum) / span * height : top + height / 2,
    value,
  }));
}

function MiniChart({ measure, values }: { measure: Measure; values: readonly number[] }) {
  const item = measures[measure];
  const points = pointsFor(values, 2, 76, 3, 19);
  const last = points[points.length - 1];
  return <svg viewBox="0 0 80 25" aria-hidden="true" className="h-7 w-20 shrink-0">
    <polyline points={points.map(({ x, y }) => `${x},${y}`).join(" ")} fill="none" stroke={item.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={last.x} cy={last.y} r="2.5" fill={item.color} />
  </svg>;
}

function MeasurementChart({ measure, records }: { measure: Measure; records: RecordPoint[] }) {
  const [selected, setSelected] = useState(records.length - 1);
  const item = measures[measure];
  const points = pointsFor(records.map((record) => record.value), 9, 82, 25, 55);
  return <div>
    <div className="mt-5 overflow-x-auto"><div style={{ minWidth: `${Math.max(260, records.length * 85)}px` }}><div className="relative h-44 sm:h-52">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
        <path d="M0 20H100 M0 50H100 M0 80H100" stroke="#e9eef2" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path d={`M${points[0].x} 100 ${points.map(({ x, y }) => `L${x} ${y}`).join(" ")} L${points[points.length - 1].x} 100 Z`} fill={item.fill} />
        <polyline points={points.map(({ x, y }) => `${x},${y}`).join(" ")} fill="none" stroke={item.color} strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      {points.map((point, index) => <div key={records[index].date}><span aria-hidden="true" style={{ left: `${point.x}%`, top: `calc(${point.y}% - 22px)`, color: item.color }} className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold">{number(point.value)} {item.unit}</span><button type="button" onClick={() => setSelected(index)} aria-pressed={selected === index} aria-label={`${dateLabel(records[index].date)}: ${number(point.value)} ${item.unit}`} style={{ left: `${point.x}%`, top: `${point.y}%` }} className={`absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${focus}`}><span style={{ backgroundColor: item.color, boxShadow: selected === index ? `0 0 0 4px ${item.border}` : undefined }} className={`size-3 rounded-full border-2 border-white ${selected === index ? "scale-125" : ""}`} /></button></div>)}
    </div>
    <div className={`mt-2 flex text-[11px] text-[#71858c] ${records.length === 1 ? "justify-center" : "justify-between"}`}><span>{dateLabel(records[0].date)}</span>{records.length > 1 && <span>{dateLabel(records[records.length - 1].date)}</span>}</div></div></div>
    <div aria-live="polite" style={{ backgroundColor: item.fill }} className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3"><div><p className="text-xs font-semibold text-[#526e75]">{dateLabel(records[selected].date)}</p><p className="mt-1 text-sm font-semibold">{number(points[selected].value)} {item.unit}</p></div><span className="text-xs text-[#71858c]">Medición de ejemplo</span></div>
    <p className="mt-3 text-xs leading-5 text-[#71858c]">Toca un punto para ver su fecha. Los puntos están ordenados por registro, no por el tiempo transcurrido; la gráfica no empieza necesariamente en cero. En móvil puedes deslizarla.</p>
  </div>;
}

export function BodyProgressExample({ onTraining, isLockedPreview = false }: { onTraining: () => void; isLockedPreview?: boolean }) {
  const [phase, setPhase] = useState<Phase>("actual");
  const [measure, setMeasure] = useState<Measure>("peso");
  const [goal, setGoal] = useState<Goal>("mantenimiento");
  const [hasData, setHasData] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formError, setFormError] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [period, setPeriod] = useState<Period>("4semanas");
  const [year, setYear] = useState("2026");
  const [month, setMonth] = useState("11");
  const item = measures[measure];
  const records = recordsFor(measure, phase, period, year, month);
  const values = records.map((record) => record.value);
  const weightRecords = recordsFor("peso", phase, period, year, month);
  const latestWeight = weightRecords[weightRecords.length - 1];
  const phaseEnd = dates[phase][dates[phase].length - 1];
  const goalTitle = phase === "anterior" ? "Pérdida de peso" : goal === "mantenimiento" ? "Mantenimiento" : "Ganar fuerza";
  const periodLabel = period === "4semanas" ? `4 semanas hasta ${dateLabel(phaseEnd)}` : period === "mes" ? `${months[Number(month) - 1]} ${year}` : year;

  return <div className="space-y-4">
    {!isLockedPreview && <div role="group" aria-label="Estado de los datos corporales" className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#dce9e7] bg-white p-3"><span className="px-1 text-xs font-semibold text-[#526e75]">Probar la vista:</span>{([{ value: true, label: "Con registros" }, { value: false, label: "Sin registros" }] as const).map((option) => <button key={option.label} type="button" aria-pressed={hasData === option.value} onClick={() => { setHasData(option.value); setShowForm(false); setFormSubmitted(false); setFormError(false); }} className={`min-h-10 rounded-full border px-4 text-xs font-semibold ${hasData === option.value ? "border-[#375dac] bg-[#edf2ff] text-[#375dac]" : "border-[#e1e9eb] text-[#647b82]"} ${focus}`}>{option.label}</button>)}</div>}

    <section className="relative overflow-hidden rounded-[1.5rem] bg-[#173b44] p-6 text-white sm:p-7"><div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border border-white/10 shadow-[0_0_0_3rem_rgba(255,255,255,0.025),0_0_0_6rem_rgba(255,255,255,0.02)]" /><div className="relative flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#b6caff]">Tu evolución corporal · ejemplo</p><h3 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Mucho más que una cifra.</h3><p className="mt-2 max-w-xl text-sm leading-6 text-[#d0e3e1]">Tus medidas, tu objetivo y tu recorrido, en una sola mirada.</p></div><button type="button" onClick={() => { setShowForm(!showForm); setFormSubmitted(false); setFormError(false); }} aria-expanded={showForm} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#173b44] ${focus}`}><Plus size={16} aria-hidden="true" />{showForm ? "Cerrar registro" : "Añadir medición"}</button></div></section>

    {showForm && <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); const hasValue = measureIds.some((id) => String(data.get(id) ?? "").trim() !== ""); setFormError(!hasValue); setFormSubmitted(hasValue); }} onChange={() => { setFormError(false); setFormSubmitted(false); }} className={card}><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Formulario de ejemplo</p><h3 className="mt-2 text-lg font-semibold">Añadir una medición</h3><p className="mt-1 text-xs leading-5 text-[#71858c]">Puedes probar el formulario. La muestra no guarda ni añade valores a la gráfica.</p><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{measureIds.map((id) => <label key={id} className="text-xs font-semibold text-[#526e75]">{measures[id].label} ({measures[id].unit})<input name={id} type="number" step="0.1" min="0.1" placeholder="Opcional" className={`mt-2 min-h-11 w-full rounded-xl border border-[#dce6e8] px-3 text-sm ${focus}`} /></label>)}</div><button type="submit" className={`mt-4 ${secondary}`}><Check size={16} aria-hidden="true" /> Probar registro</button>{formError && <p role="alert" className="mt-3 text-xs font-semibold text-[#b6503c]">Introduce al menos una medida para probar el registro.</p>}{formSubmitted && <p role="status" className="mt-3 text-xs font-semibold text-[#08786f]">Simulación completada: no se ha guardado ni cambiado ningún dato.</p>}</form>}

    {hasData ? <>
      <div className="flex flex-wrap items-end justify-between gap-3 pt-1"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Tus medidas · datos ficticios</p><h3 className="mt-2 text-xl font-semibold">Elige una medida y explora</h3><p className="mt-1 text-sm leading-6 text-[#71858c]">Pulsa una tarjeta para cambiar la gráfica sin salir de esta vista.</p></div><div role="group" aria-label="Etapa de ejemplo" className="flex rounded-xl border border-[#e1e9eb] bg-white p-1">{([{ id: "actual", label: "Etapa actual" }, { id: "anterior", label: "Etapa anterior" }] as const).map((option) => <button key={option.id} type="button" aria-pressed={phase === option.id} onClick={() => setPhase(option.id)} className={`min-h-10 rounded-lg px-3 text-xs font-semibold ${phase === option.id ? "bg-[#edf2ff] text-[#375dac]" : "text-[#71858c]"} ${focus}`}>{option.label}</button>)}</div></div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#e1e9eb] bg-white p-3"><div><p className="px-1 text-xs font-semibold text-[#526e75]">Periodo de la etapa</p><div role="group" aria-label="Periodo de medidas" className="mt-2 flex flex-wrap gap-1">{([{ id: "4semanas", label: "4 semanas" }, { id: "mes", label: "Por mes" }, { id: "ano", label: "Por año" }] as const).map((option) => <button key={option.id} type="button" aria-pressed={period === option.id} onClick={() => { setPeriod(option.id); setShowRecords(false); }} className={`min-h-10 rounded-lg px-3 text-xs font-semibold ${period === option.id ? "bg-[#edf2ff] text-[#375dac]" : "text-[#71858c] hover:bg-[#f7f9fa]"} ${focus}`}>{option.label}</button>)}</div></div>{period === "mes" && <label className="text-xs font-semibold text-[#526e75]">Mes<select value={month} onChange={(event) => { setMonth(event.target.value); setShowRecords(false); }} className={`mt-2 block min-h-10 rounded-xl border border-[#dce6e8] bg-white px-3 text-sm ${focus}`}>{months.map((label, index) => <option key={label} value={String(index + 1).padStart(2, "0")}>{label}</option>)}</select></label>}{period !== "4semanas" && <label className="text-xs font-semibold text-[#526e75]">Año<select value={year} onChange={(event) => { setYear(event.target.value); setShowRecords(false); }} className={`mt-2 block min-h-10 rounded-xl border border-[#dce6e8] bg-white px-3 text-sm ${focus}`}><option value="2026">2026</option><option value="2025">2025</option></select></label>}<p className="pb-2 text-xs text-[#71858c]">{periodLabel} · datos de ejemplo</p></div>

      <div role="group" aria-label="Seleccionar medida corporal" className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">{measureIds.map((id) => {
        const metric = measures[id];
        const metricValues = recordsFor(id, phase, period, year, month).map((record) => record.value);
        const selected = id === measure;
        return <button key={id} type="button" aria-pressed={selected} onClick={() => { setMeasure(id); setShowRecords(false); }} style={{ backgroundColor: metric.fill, borderColor: selected ? metric.color : metric.border }} className={`min-w-0 rounded-2xl border p-3 text-left transition-shadow hover:shadow-md ${selected ? "ring-2 ring-offset-2" : ""} ${focus}`}><span className="flex items-center justify-between gap-2"><span style={{ color: metric.color }} className="text-xs font-bold">{metric.label}</span>{selected && <Check size={16} style={{ color: metric.color }} aria-hidden="true" />}</span><span className="mt-3 block text-xl font-semibold tracking-tight">{metricValues.length ? <>{number(metricValues[metricValues.length - 1])} <span className="text-xs font-normal text-[#647b82]">{metric.unit}</span></> : <span className="text-sm text-[#647b82]">Sin registros</span>}</span><span className="mt-1 flex flex-col items-start gap-1 sm:flex-row sm:items-end sm:justify-between"><span className="text-[11px] leading-5 text-[#526e75]">{metricValues.length ? change(metricValues, metric.unit) : "Este periodo"}<span className="block text-[#71858c]">{selected ? "Viendo gráfica" : "Ver gráfica"}</span></span>{metricValues.length > 0 && <MiniChart measure={id} values={metricValues} />}</span></button>;
      })}</div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <section className={card}><div className="flex flex-wrap items-start justify-between gap-3"><div aria-live="polite"><p style={{ color: item.color }} className="text-xs font-bold uppercase tracking-[0.14em]">Tu gráfica · {periodLabel}</p><h3 className="mt-2 text-xl font-semibold">Evolución de {item.label.toLowerCase()}</h3></div>{values.length > 0 && <span style={{ backgroundColor: item.fill, color: item.color }} className="rounded-full px-3 py-1.5 text-xs font-semibold">{change(values, item.unit)}{values.length > 1 ? " en este periodo" : ""}</span>}</div>{records.length ? <><div className="mt-4"><p className="text-xs text-[#71858c]">Último registro del periodo · {dateLabel(records[records.length - 1].date)}</p><p className="mt-1 text-2xl font-semibold">{number(values[values.length - 1])} <span className="text-sm font-normal text-[#71858c]">{item.unit}</span></p></div><MeasurementChart key={`${measure}-${phase}-${period}-${year}-${month}`} measure={measure} records={records} /><button type="button" onClick={() => setShowRecords(!showRecords)} aria-expanded={showRecords} className={`mt-2 ${link}`}>{showRecords ? "Ocultar registros" : "Ver todos los registros"} <ChevronDown size={16} className={showRecords ? "rotate-180" : ""} aria-hidden="true" /></button>{showRecords && <div className="mt-1 divide-y divide-[#edf1f2] rounded-2xl border border-[#e8eef0] px-4">{records.map((record) => <div key={record.date} className="flex items-center justify-between gap-3 py-3"><span className="text-xs leading-5 text-[#71858c]">{dateLabel(record.date)}</span><span className="shrink-0 text-sm font-semibold">{number(record.value)} {item.unit}</span></div>)}</div>}</> : <p role="status" className="mt-5 rounded-2xl bg-[#f7f9fc] p-4 text-sm leading-6 text-[#71858c]">No hay registros de esta medida en {periodLabel} para la etapa seleccionada. Prueba otro periodo o etapa.</p>}</section>
        <section className={card}><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f3eefb] text-[#7550a4]"><Target size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">El contexto importa</p><h3 className="mt-2 text-xl font-semibold">Objetivo: {goalTitle.toLowerCase()}</h3></div></div><p className="mt-4 text-sm leading-6 text-[#71858c]">{phase === "anterior" ? "Esta etapa terminó al cambiar de objetivo. Sus medidas se muestran en su propio contexto." : goal === "fuerza" ? "Un objetivo de ejemplo sin peso objetivo. El progreso también puede verse en tus entrenamientos." : "En este ejemplo el objetivo es mantenimiento, con un rango elegido de 72–74 kg."}</p><div className="mt-4 rounded-2xl bg-[#f8f6fc] p-4"><p className="text-xs font-semibold text-[#7550a4]">Un mensaje para ti · ejemplo</p><p className="mt-2 text-sm leading-6 text-[#526e75]">{!latestWeight ? "En este periodo no hay peso registrado para valorar el objetivo. Cada persona avanza a su ritmo." : phase === "anterior" ? "Has dejado constancia de tu recorrido en esta etapa. ¡Cada paso cuenta!" : goal === "fuerza" ? "Tu objetivo va más allá del peso. Cada registro te ayuda a conocer tu recorrido; ¡sigue a tu ritmo!" : latestWeight.value >= 72 && latestWeight.value <= 74 ? `Tu registro del ${dateLabel(latestWeight.date)} está dentro del rango de ejemplo elegido. ¡Sigue a tu ritmo!` : "Una medición fuera del rango elegido no define todo tu progreso. Puedes observar la tendencia con calma."}</p></div><p className="mt-3 text-xs leading-5 text-[#71858c]">Los mensajes describen datos de ejemplo; no indican por sí solos cambios de grasa o músculo.</p><button type="button" onClick={() => setShowContext(!showContext)} aria-expanded={showContext} className={`mt-3 ${link}`}>{showContext ? "Ocultar orientación" : "Qué puedo revisar"} <ChevronDown size={16} className={showContext ? "rotate-180" : ""} aria-hidden="true" /></button>{showContext && <div className="mt-2 rounded-2xl border border-[#e7e1ef] p-4"><p className="text-sm leading-6 text-[#526e75]">{phase === "anterior" ? "Puedes comparar los registros de esta etapa con el objetivo que tenías entonces." : goal === "fuerza" ? "Puedes consultar tu evolución de entrenamiento sin convertir el peso en una meta." : "Puedes consultar la tendencia y valorar si el objetivo de mantenimiento sigue encajando contigo."}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">Las medidas pueden variar por muchos motivos; no deducen causas ni sustituyen el consejo de un profesional.</p><button type="button" onClick={onTraining} className={`mt-2 ${link}`}>Explorar entrenamiento <ArrowRight size={15} aria-hidden="true" /></button></div>}</section>
      </div>

      <section className={card}><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff4e8] text-[#a6672a]"><History size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a6672a]">Objetivos y etapas · ejemplo</p><h3 className="mt-2 text-xl font-semibold">Tu historia, con contexto</h3><p className="mt-2 text-sm leading-6 text-[#71858c]">Cambia de etapa y las tarjetas y la gráfica de arriba se actualizarán.</p></div></div><div className="mt-4 grid gap-2 md:grid-cols-2">{([{ id: "actual", title: goal === "fuerza" ? "Ganar fuerza" : "Mantenimiento", label: "Etapa actual · desde septiembre de 2026" }, { id: "anterior", title: "Pérdida de peso", label: "Etapa anterior · noviembre de 2025 a septiembre de 2026" }] as const).map((option) => <button key={option.id} type="button" onClick={() => setPhase(option.id)} aria-pressed={phase === option.id} className={`rounded-2xl border p-4 text-left ${phase === option.id ? "border-[#d7b97e] bg-[#fffaf1]" : "border-[#e5ebee] bg-white hover:bg-[#fafbfc]"} ${focus}`}><span className="flex items-center justify-between gap-2 text-sm font-semibold">{option.title}{phase === option.id && <Check size={16} className="text-[#a6672a]" aria-hidden="true" />}</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">{option.label}</span></button>)}</div><div className="mt-4"><p className="text-xs font-semibold text-[#526e75]">Probar otro objetivo para la etapa actual:</p><div role="group" aria-label="Objetivo actual de ejemplo" className="mt-2 flex flex-wrap gap-2">{([{ id: "mantenimiento", label: "Mantenimiento" }, { id: "fuerza", label: "Ganar fuerza · sin peso objetivo" }] as const).map((option) => <button key={option.id} type="button" onClick={() => { setGoal(option.id); setPhase("actual"); }} aria-pressed={goal === option.id} className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${goal === option.id ? "border-[#7550a4] bg-[#f3eefb] text-[#7550a4]" : "border-[#e1e9eb] text-[#71858c]"} ${focus}`}>{option.label}</button>)}</div></div><p className="mt-3 text-xs leading-5 text-[#71858c]">Objetivos y etapas ficticios: elegirlos aquí no modifica tu cuenta.</p></section>
    </> : <section className={card}><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#edf2ff] text-[#375dac]"><Ruler size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Tu historia empieza aquí</p><h3 className="mt-2 text-xl font-semibold">Aún no hay medidas para comparar</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-[#71858c]">Cuando añadas registros, podrás consultar su evolución. Tu objetivo puede ser distinto al peso.</p><button type="button" onClick={() => setShowForm(true)} className={`mt-2 ${link}`}>Probar una medición <ArrowRight size={16} aria-hidden="true" /></button></div></div></section>}
    <p className="flex items-start gap-2 text-xs leading-5 text-[#71858c]"><Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> Datos, objetivos y funciones ficticios. La muestra no consulta tu cuenta ni guarda datos o cambios.</p>
  </div>;
}
