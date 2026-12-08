"use client";

import { Activity, ArrowRight, BarChart3, CalendarDays, CreditCard, Dumbbell, LayoutDashboard, ShieldCheck, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type Period = 7 | 30;
type Area = "Usuarios" | "Suscripciones" | "Analítica";

const registrations = [2, 6, 12, 25];
const sessions = [1, 2, 7, 9, 16];
const users = [
  { name: "Alex", registered: "Hace 2 días", plan: "Completo", subscription: "Free" },
  { name: "Dani", registered: "Hace 6 días", plan: "Pendiente", subscription: "Mensual" },
  { name: "Noa", registered: "Hace 12 días", plan: "Completo", subscription: "Anual" },
] as const;
const areas = [
  { title: "Usuarios", text: "Busca perfiles y revisa sus datos.", icon: Users },
  { title: "Suscripciones", text: "Consulta planes y estados.", icon: CreditCard },
  { title: "Analítica", text: "Explora los eventos disponibles.", icon: BarChart3 },
] as const;
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

export function AdminPreview() {
  const [period, setPeriod] = useState<Period>(7);
  const [selectedArea, setSelectedArea] = useState<Area | null>(null);
  const metrics = [
    { title: "Nuevos registros", value: registrations.filter((days) => days <= period).length, detail: `Últimos ${period} días`, icon: Users, tone: "bg-[#e7f6f3] text-[#08786f]" },
    { title: "Entrenamientos completados", value: sessions.filter((days) => days <= period).length, detail: `Últimos ${period} días`, icon: Dumbbell, tone: "bg-[#edf2ff] text-[#466dc0]" },
    { title: "Suscripciones de pago activas", value: 2, detail: "Estado actual · ejemplo", icon: CreditCard, tone: "bg-[#fff3e8] text-[#aa6b2a]" },
    { title: "Usuarios con ambos planes", value: users.filter((user) => user.plan === "Completo").length, detail: "Entrenamiento y nutrición · ejemplo", icon: Activity, tone: "bg-[#f1eef9] text-[#7550a4]" },
  ];

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra de administración.</strong> Cifras y usuarios ficticios. No consulta ni modifica datos reales.</div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5">
        <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Administración · muestra</span></span></div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8e7] bg-white px-3 py-2 text-xs font-semibold text-[#526e75]"><ShieldCheck size={15} aria-hidden="true" /> Vista de ejemplo</span>
      </header>

      <section className="relative mt-6 overflow-hidden rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border border-white/10 shadow-[0_0_0_3rem_rgba(255,255,255,0.025),0_0_0_6rem_rgba(255,255,255,0.02)]" />
        <div className="relative"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a6eee0]">Tu espacio de gestión</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Centro de control.</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#d0e3e1]">Una vista clara para revisar la actividad, los usuarios y sus planes.</p></div>
      </section>

      <section className="mt-7" aria-labelledby="admin-summary-title">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Vista general</p><h2 id="admin-summary-title" className="mt-2 text-2xl font-semibold tracking-tight">Tu actividad de un vistazo</h2><p className="mt-2 text-sm leading-6 text-[#647b82]">Los registros y entrenamientos cambian con el periodo; los otros indicadores muestran un estado de ejemplo.</p></div><div role="group" aria-label="Periodo de ejemplo" className="flex gap-2 rounded-full border border-[#e1e9eb] bg-white p-1">{([7, 30] as const).map((value) => <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)} className={`min-h-10 rounded-full px-4 text-xs font-semibold ${period === value ? "bg-[#173b44] text-white" : "text-[#526e75] hover:bg-[#f1f8f6]"} ${focus}`}>{value} días</button>)}</div></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ title, value, detail, icon: Icon, tone }) => <article key={title} className="min-w-0 rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5"><span className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span><p className="mt-4 text-sm text-[#647b82]">{title}</p><p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">{detail}</p></article>)}</div>
      </section>

      <div className="mt-7 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <section className="min-w-0 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="admin-users-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Personas</p><h2 id="admin-users-title" className="mt-2 text-xl font-semibold">Usuarios de ejemplo</h2><p className="mt-1 text-sm leading-6 text-[#71858c]">Una forma rápida de consultar registros recientes.</p></div><span className="rounded-full bg-[#f1f8f6] px-3 py-2 text-xs font-semibold text-[#08786f]">Datos ficticios</span></div>
          <div className="mt-5 space-y-2">{users.map((user) => <article key={user.name} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#edf2f1] p-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-sm font-bold text-[#08786f]">{user.name[0]}</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{user.name}</h3><p className="mt-1 text-xs text-[#71858c]">Alta: {user.registered} · {user.subscription}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.plan === "Completo" ? "bg-[#eef8f5] text-[#08786f]" : "bg-[#fff5e9] text-[#98632e]"}`}>Plan {user.plan.toLowerCase()}</span></article>)}</div>
        </section>
        <section className="rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="admin-areas-title">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Accesos rápidos</p><h2 id="admin-areas-title" className="mt-2 text-xl font-semibold">¿Qué quieres revisar?</h2>
          <div className="mt-4 space-y-2">{areas.map(({ title, text, icon: Icon }) => <button key={title} type="button" onClick={() => setSelectedArea(title)} className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border border-[#edf2f1] p-3 text-left hover:bg-[#f7faf9] ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1f8f6] text-[#08786f]"><Icon size={18} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{title}</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">{text}</span></span><ArrowRight size={16} className="text-[#91a5a9]" aria-hidden="true" /></button>)}</div>
          {selectedArea && <div role="status" className="mt-4 rounded-xl bg-[#f1f8f6] px-4 py-3 text-xs leading-5 text-[#315d5a]">{selectedArea}: acceso de ejemplo. Esta muestra no abre datos reales.{selectedArea === "Usuarios" && <p className="mt-2"><Link href="/preview-admin-usuarios" className={`font-semibold underline underline-offset-2 ${focus}`}>Ver la propuesta de Usuarios</Link></p>}{selectedArea === "Suscripciones" && <div className="mt-2 space-y-2"><p><Link href="/preview-admin-suscripciones" className={`font-semibold underline underline-offset-2 ${focus}`}>Ver la propuesta de Suscripciones</Link></p><p><Link href="/preview-suscripciones" className={`font-semibold underline underline-offset-2 ${focus}`}>Ver la propuesta de regalos Premium</Link></p></div>}{selectedArea === "Analítica" && <p className="mt-2"><Link href="/preview-admin-analitica" className={`font-semibold underline underline-offset-2 ${focus}`}>Ver la propuesta de Analítica</Link></p>}</div>}
        </section>
      </div>
      <p className="my-7 flex flex-wrap items-center gap-2 text-xs leading-5 text-[#71858c]"><LayoutDashboard size={15} aria-hidden="true" /><CalendarDays size={15} aria-hidden="true" /> Los indicadores de esta propuesta son ficticios; sus definiciones deberán revisarse antes de aplicarlos.</p>
    </div>
  </main>;
}
