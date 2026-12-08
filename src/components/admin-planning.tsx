"use client";

import { Activity, Apple, Dumbbell, Search } from "lucide-react";
import { useState } from "react";

export type AdminPlanningUser = { id: string; name: string; email: string; goal: string; workout: boolean; nutrition: boolean };
type PlanningFilter = "all" | "complete" | "pending";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

export function AdminPlanning({ users }: { users: AdminPlanningUser[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PlanningFilter>("all");
  const visible = users.filter((user) => {
    const matchesText = `${user.name} ${user.email}`.toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es"));
    const matchesFilter = filter === "all" || (filter === "complete" && user.workout && user.nutrition) || (filter === "pending" && (!user.workout || !user.nutrition));
    return matchesText && matchesFilter;
  });
  const metrics = [
    { title: "Entrenamiento activo", count: users.filter((user) => user.workout).length, icon: Dumbbell, tone: "bg-[#e7f6f3] text-[#08786f]" },
    { title: "Nutrición activa", count: users.filter((user) => user.nutrition).length, icon: Apple, tone: "bg-[#fff1e9] text-[#b15f43]" },
    { title: "Ambos planes", count: users.filter((user) => user.workout && user.nutrition).length, icon: Activity, tone: "bg-[#edf2ff] text-[#466dc0]" },
  ];

  return <section className="py-8 sm:py-10">
    <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">Planificación</p>
    <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Planes de los usuarios</h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-[#647b82]">Consulta de un vistazo qué personas tienen una planificación activa de entrenamiento y nutrición.</p>
    <div className="mt-7 grid gap-3 sm:grid-cols-3">
      {metrics.map(({ title, count, icon: Icon, tone }) => <article key={title} className="rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5"><span className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span><p className="mt-4 text-sm text-[#647b82]">{title}</p><p className="mt-2 text-3xl font-semibold">{count}</p><p className="mt-1 text-xs text-[#71858c]">Personas con planes activos</p></article>)}
    </div>
    <section className="mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="planning-list">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Estado actual</p><h2 id="planning-list" className="mt-2 text-xl font-semibold">Planes por persona</h2><p className="mt-1 text-sm text-[#71858c]">Los indicadores muestran únicamente si existe un plan activo.</p></div><p className="text-sm font-semibold text-[#647b82]">{visible.length} {visible.length === 1 ? "persona" : "personas"}</p></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="relative block"><span className="sr-only">Buscar por nombre o correo</span><Search size={17} className="pointer-events-none absolute left-4 top-4 text-[#71858c]" aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre o correo" className={`min-h-12 w-full rounded-xl border border-[#dce6e8] bg-white pl-11 pr-4 text-sm ${focus}`} /></label>
        <label><span className="sr-only">Filtrar por estado de planes</span><select value={filter} onChange={(event) => {
          const value = event.target.value;
          if (value === "all" || value === "complete" || value === "pending") setFilter(value);
        }} className={`min-h-12 w-full rounded-xl border border-[#dce6e8] bg-white px-4 text-sm text-[#526e75] ${focus}`}><option value="all">Todos los estados</option><option value="complete">Ambos planes activos</option><option value="pending">Con algún plan pendiente</option></select></label>
      </div>
      <div className="mt-5 space-y-3">
        {visible.length ? visible.map((user) => <article key={user.id} className="grid gap-4 rounded-2xl border border-[#edf2f1] p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center"><div className="min-w-0"><h3 className="text-sm font-semibold">{user.name}</h3>{user.email && <p className="mt-1 break-all text-xs text-[#71858c]">{user.email}</p>}<p className="mt-2 text-xs text-[#647b82]">Objetivo: {user.goal}</p></div><div className="flex flex-wrap gap-2 sm:justify-end"><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.workout ? "bg-[#e7f6f3] text-[#08786f]" : "bg-[#f3f5f6] text-[#647b82]"}`}>Entrenamiento · {user.workout ? "Activo" : "Sin plan"}</span><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.nutrition ? "bg-[#fff1e9] text-[#a85a40]" : "bg-[#f3f5f6] text-[#647b82]"}`}>Nutrición · {user.nutrition ? "Activa" : "Sin plan"}</span></div></article>) : <p className="rounded-2xl bg-[#f7faf9] p-5 text-sm text-[#647b82]">{users.length ? "No hay personas que coincidan con los filtros." : "Todavía no hay usuarios registrados."}</p>}
      </div>
    </section>
  </section>;
}
