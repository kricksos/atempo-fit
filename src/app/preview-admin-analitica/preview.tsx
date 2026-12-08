"use client";

import { Activity, Apple, ArrowLeft, BarChart3, ChevronDown, Dumbbell, Eye, ShieldCheck, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type Period = 7 | 30;

const examples: Record<Period, {
  signups: number;
  previousSignups: number;
  trainedUsers: number;
  previousTrainedUsers: number;
  workouts: number;
  previousWorkouts: number;
  newWithoutWorkout: number;
  events: { dashboard: number; started: number; completed: number; weight: number };
}> = {
  7: { signups: 5, previousSignups: 8, trainedUsers: 9, previousTrainedUsers: 8, workouts: 24, previousWorkouts: 20, newWithoutWorkout: 2, events: { dashboard: 11, started: 5, completed: 4, weight: 2 } },
  30: { signups: 18, previousSignups: 12, trainedUsers: 31, previousTrainedUsers: 27, workouts: 95, previousWorkouts: 82, newWithoutWorkout: 3, events: { dashboard: 50, started: 20, completed: 15, weight: 7 } },
};

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

function comparison(current: number, previous: number) {
  const difference = current - previous;
  if (difference === 0) return `Igual que los ${previous} del periodo anterior`;
  return `${difference > 0 ? "+" : ""}${difference} frente al periodo anterior (${previous})`;
}

export function AnalyticsPreview() {
  const [period, setPeriod] = useState<Period>(30);
  const data = examples[period];
  const metrics = [
    { title: "Altas nuevas", value: data.signups, previous: data.previousSignups, description: "Cuentas creadas en el periodo.", icon: UserPlus, tone: "bg-[#e7f6f3] text-[#08786f]" },
    { title: "Personas que entrenaron", value: data.trainedUsers, previous: data.previousTrainedUsers, description: "Usuarios distintos con al menos un entrenamiento completado.", icon: Users, tone: "bg-[#edf2ff] text-[#375dac]" },
    { title: "Entrenamientos completados", value: data.workouts, previous: data.previousWorkouts, description: "Total de sesiones terminadas; una persona puede completar varias.", icon: Dumbbell, tone: "bg-[#f3eefb] text-[#7550a4]" },
  ];
  const eventRows = [
    { label: "Visitas al dashboard", value: data.events.dashboard },
    { label: "Entrenamientos iniciados", value: data.events.started },
    { label: "Entrenamientos completados", value: data.events.completed },
    { label: "Registros de peso", value: data.events.weight },
  ];

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Nueva propuesta de Analítica.</strong> Las cifras son ficticias. No consulta ni modifica cuentas, entrenamientos ni pagos.</div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5"><Link href="/preview-administracion" className={`inline-flex items-center gap-2 text-sm font-semibold text-[#315d5a] ${focus}`}><ArrowLeft size={17} /> Vista general de ejemplo</Link><span className="inline-flex items-center gap-2 rounded-full border border-[#dce8e7] bg-white px-3 py-2 text-xs font-semibold text-[#526e75]"><ShieldCheck size={15} aria-hidden="true" /> Vista de ejemplo</span></header>

      <section className="mt-7" aria-labelledby="analytics-preview-title">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Administración / Analítica</p><h1 id="analytics-preview-title" className="mt-2 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Cómo va Atempo.</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#647b82]">Una visión práctica de las altas y el entrenamiento, con contexto para saber qué revisar.</p></div><div role="group" aria-label="Periodo de ejemplo" className="flex gap-1 rounded-full border border-[#e1e9eb] bg-white p-1">{([7, 30] as const).map((value) => <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)} className={`min-h-10 rounded-full px-4 text-xs font-semibold ${period === value ? "bg-[#173b44] text-white" : "text-[#526e75] hover:bg-[#f1f8f6]"} ${focus}`}>{value} días</button>)}</div></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">{metrics.map(({ title, value, previous, description, icon: Icon, tone }) => <article key={title} className="min-w-0 rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5"><span className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span><h2 className="mt-4 text-sm font-medium text-[#647b82]">{title}</h2><p className="mt-2 text-3xl font-semibold" aria-label={`${value} ${title.toLowerCase()}`}>{value}</p><p className="mt-2 text-xs font-semibold text-[#315d5a]">{comparison(value, previous)}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">{description}</p></article>)}</div>
        <p className="mt-3 text-xs leading-5 text-[#71858c]">Ejemplo: los últimos {period} días se comparan con los {period} días inmediatamente anteriores. Personas y sesiones son recuentos diferentes.</p>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <section className="min-w-0 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="review-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Para revisar</p><h2 id="review-title" className="mt-2 text-xl font-semibold">¿Dónde mirar primero?</h2><p className="mt-1 text-sm leading-6 text-[#71858c]">Son señales para consultar, no errores ni diagnósticos.</p></div><span className="rounded-full bg-[#f1f8f6] px-3 py-2 text-xs font-semibold text-[#08786f]">Datos ficticios</span></div>
          <div className="mt-5 space-y-3">
            <details className="group rounded-2xl border border-[#dce8e7] bg-[#f8fbfa]"><summary className={`flex min-h-20 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><UserPlus size={18} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{data.newWithoutWorkout} de {data.signups} altas recientes sin rutina activa</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">Cuentas creadas en los últimos {period} días · situación actual</span></span><ChevronDown size={17} aria-hidden="true" className="shrink-0 text-[#91a5a9] transition-transform group-open:rotate-180" /></summary><p className="border-t border-[#e6eeee] px-4 py-3 text-xs leading-5 text-[#526e75]">Podrías revisar su ficha en Usuarios para comprobar si necesitan ayuda. No tener rutina activa puede ser una decisión personal; no implica que haya ocurrido un error.</p></details>
            <details className="group rounded-2xl border border-[#e1e9eb] bg-white"><summary className={`flex min-h-20 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[#375dac]"><Dumbbell size={18} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">14 cuentas sin rutina activa</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">Todas las cuentas del ejemplo · situación actual</span></span><ChevronDown size={17} aria-hidden="true" className="shrink-0 text-[#91a5a9] transition-transform group-open:rotate-180" /></summary><p className="border-t border-[#edf2f1] px-4 py-3 text-xs leading-5 text-[#526e75]">Incluye las altas recientes sin rutina. Es un estado actual, no una medida de abandono ni de actividad anterior.</p></details>
            <details className="group rounded-2xl border border-[#e1e9eb] bg-white"><summary className={`flex min-h-20 cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff0eb] text-[#a95139]"><Apple size={18} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">38 cuentas sin dieta activa</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">Todas las cuentas del ejemplo · situación actual</span></span><ChevronDown size={17} aria-hidden="true" className="shrink-0 text-[#91a5a9] transition-transform group-open:rotate-180" /></summary><p className="border-t border-[#edf2f1] px-4 py-3 text-xs leading-5 text-[#526e75]">No indica que exista un problema: puede haber usuarios que no utilicen nutrición o no tengan acceso Premium.</p></details>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">Planes y cobros</p><h2 className="mt-2 text-lg font-semibold">No confundir acceso con pago</h2><p className="mt-3 text-sm leading-6 text-[#647b82]">Un plan en el perfil puede ser manual o de pruebas. Para comprobar cobros o incidencias de facturación hay que consultar Stripe.</p></section>
          <section className="rounded-[1.5rem] border border-[#eadfcf] bg-[#fffaf3] p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a96c27]">Antes de aplicarlo</p><h2 className="mt-2 text-lg font-semibold">Datos y privacidad</h2><p className="mt-3 text-sm leading-6 text-[#795d3e]">La propuesta usa cuentas, planes y sesiones como fuentes distintas de los eventos opcionales. Habría que comprobar consultas, límites y permisos, y revisar el uso de estos datos antes de integrarla.</p></section>
        </aside>
      </div>

      <details className="group mt-5 rounded-[1.5rem] border border-[#e1e9eb] bg-white">
        <summary className={`flex min-h-20 cursor-pointer list-none items-center gap-3 p-5 [&::-webkit-details-marker]:hidden ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[#375dac]"><BarChart3 size={18} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Eventos de analítica opcional</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">Una vista complementaria · últimos {period} días</span></span><ChevronDown size={17} aria-hidden="true" className="shrink-0 text-[#91a5a9] transition-transform group-open:rotate-180" /></summary>
        <div className="border-t border-[#edf2f1] p-5"><p className="text-xs leading-5 text-[#647b82]">Solo se intentan registrar con consentimiento de analítica. Pueden no recoger todas las acciones y no deben compararse como un embudo. Las sesiones reales de arriba usan otra fuente.</p><div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{eventRows.map((row) => <div key={row.label} className="rounded-xl bg-[#f8fbfa] p-4"><p className="text-xs text-[#71858c]">{row.label}</p><p className="mt-2 text-xl font-semibold">{row.value}</p></div>)}</div><p className="mt-4 flex items-start gap-2 text-xs leading-5 text-[#71858c]"><Eye size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> La creación de cuentas y la generación de planes no se envían actualmente como eventos. Sus ceros no serían una medida fiable.</p></div>
      </details>
      <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-[#71858c]"><Activity size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> Las cifras y comparaciones de esta página son ejemplos; la sección real aún no utiliza este diseño.</p>
    </div>
  </main>;
}
