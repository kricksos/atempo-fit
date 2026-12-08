"use client";

import { ArrowLeft, ArrowRight, Clock3, Dumbbell, Heart, House, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

type Routine = {
  id: string;
  name: string;
  place: "Casa" | "Gimnasio";
  level: "Principiante" | "Intermedio";
  days: number;
  minutes: number;
  equipment: string;
  origin: "Propuesta propia" | "Adaptación de estudio";
  blocked?: boolean;
};

const routines: Routine[] = [
  { id: "casa-2", name: "Cuerpo completo · ejemplo A", place: "Casa", level: "Principiante", days: 2, minutes: 40, equipment: "Sin material", origin: "Propuesta propia" },
  { id: "casa-3", name: "Cuerpo completo · ejemplo B", place: "Casa", level: "Intermedio", days: 3, minutes: 50, equipment: "Mancuernas", origin: "Adaptación de estudio" },
  { id: "gym-3", name: "Entrenamiento · ejemplo C", place: "Gimnasio", level: "Principiante", days: 3, minutes: 55, equipment: "Máquinas", origin: "Propuesta propia", blocked: true },
  { id: "gym-4", name: "Entrenamiento · ejemplo D", place: "Gimnasio", level: "Intermedio", days: 4, minutes: 65, equipment: "Mancuernas", origin: "Adaptación de estudio" },
];
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const secondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d6e5e2] bg-white px-4 text-sm font-semibold text-[#315d5a] hover:bg-[#f1f8f6] ${focus}`;
const primary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] disabled:cursor-not-allowed disabled:opacity-40 ${focus}`;
const field = `mt-2 min-h-11 w-full rounded-xl border border-[#dce6e8] bg-white px-3 text-sm text-[#173b44] ${focus}`;

export function RoutineLibraryPreview() {
  const [place, setPlace] = useState("all");
  const [level, setLevel] = useState("all");
  const [days, setDays] = useState("all");
  const [equipment, setEquipment] = useState("all");
  const [duration, setDuration] = useState("all");
  const [origin, setOrigin] = useState("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const filtered = routines.filter((routine) =>
    (place === "all" || routine.place === place) &&
    (level === "all" || routine.level === level) &&
    (days === "all" || routine.days === Number(days)) &&
    (equipment === "all" || routine.equipment === equipment) &&
    (duration === "all" || routine.minutes <= Number(duration)) &&
    (origin === "all" || routine.origin === origin) &&
    (!favoritesOnly || favorites.includes(routine.id)));
  const selectedRoutine = routines.find((routine) => routine.id === selected);

  function resetFilters() {
    setPlace("all"); setLevel("all"); setDays("all"); setEquipment("all"); setDuration("all"); setOrigin("all"); setFavoritesOnly(false);
  }

  function toggleFavorite(id: string) {
    setFavorites((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra de diseño.</strong> Rutinas, compatibilidad y acciones ficticias. No consulta, guarda ni activa ninguna rutina.</div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5"><div><p className="text-sm font-bold">Atempo Fit</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79]">Biblioteca de rutinas · muestra</p></div><span className="rounded-full border border-[#dce8e7] bg-white px-4 py-2 text-xs font-semibold text-[#526e75]">Tu entrenamiento</span></header>
      {selectedRoutine ? <>
        <button type="button" onClick={() => { setSelected(null); setMessage(""); }} className={`mt-6 ${secondary}`}><ArrowLeft size={16} aria-hidden="true" /> Volver a la biblioteca</button>
        <section className="mt-5 rounded-[1.75rem] border border-[#e1e9eb] bg-white p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">Detalle de ejemplo</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em]">{selectedRoutine.name}</h1><p className="mt-3 text-sm leading-6 text-[#647b82]">Una vista para revisar las sesiones antes de decidir.</p></div><span className="rounded-full bg-[#e7f6f3] px-3 py-2 text-xs font-semibold text-[#08786f]">{selectedRoutine.level}</span></div>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-[#526e75]">{[selectedRoutine.place, `${selectedRoutine.days} días`, `${selectedRoutine.minutes} min de fuerza estimados`, selectedRoutine.equipment].map((item) => <span key={item} className="rounded-full bg-[#f1f6f5] px-3 py-2">{item}</span>)}</div>
          <p className="mt-4 text-sm leading-6 text-[#647b82]">La duración es orientativa; el cardio se suma aparte. Estas fichas no representan una rutina real ni una recomendación profesional.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">{Array.from({ length: selectedRoutine.days }, (_, index) => <article key={index} className="rounded-2xl border border-[#e1eeeb] bg-[#f7fbfa] p-4"><p className="text-xs font-bold uppercase tracking-[0.13em] text-[#08786f]">Sesión {index + 1}</p><h2 className="mt-2 font-semibold">Ejercicios de ejemplo</h2><p className="mt-2 text-sm leading-6 text-[#647b82]">En la biblioteca real se muestran los ejercicios, series, repeticiones y descansos.</p></article>)}</div>
          {selectedRoutine.blocked ? <p role="status" className="mt-5 rounded-2xl border border-[#f1d8b8] bg-[#fff8ed] p-4 text-sm text-[#805321]">Ejemplo de aviso: esta rutina no coincide con el perfil ficticio y no se puede activar.</p> : <p className="mt-5 rounded-2xl border border-[#d8ebe4] bg-[#f1f8f6] p-4 text-sm text-[#315d5a]">Compatibilidad de ejemplo. La aplicación real comprueba el perfil antes de continuar; esto no garantiza que una rutina sea adecuada para ti.</p>}
          <div className="mt-5 flex flex-wrap gap-3"><button type="button" disabled={selectedRoutine.blocked} onClick={() => setMessage("Activación simulada: no se ha modificado ninguna rutina.")} className={primary}>Activar esta rutina</button><button type="button" disabled={selectedRoutine.blocked} onClick={() => setMessage("Personalización simulada: no se ha creado ninguna copia.")} className={`${secondary} disabled:cursor-not-allowed disabled:opacity-40`}>Personalizar una copia</button></div>
          {message && <p role="status" className="mt-4 text-sm font-semibold text-[#08786f]">{message}</p>}
        </section>
      </> : <>
        <section className="mt-6 overflow-hidden rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a6eee0]">Biblioteca de rutinas</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Encuentra tu forma de entrenar</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-[#cee1df]">Explora opciones para casa y gimnasio y revisa sus detalles antes de continuar.</p></section>
        <p className="mt-4 text-xs leading-5 text-[#647b82]">El catálogo real incluye propuestas propias y adaptaciones de estudios pendientes de revisión profesional. No son recomendaciones clínicas.</p>
        <section aria-label="Filtros de ejemplo" className="mt-5 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-semibold"><SlidersHorizontal size={18} aria-hidden="true" /> Encuentra tu rutina</h2><p className="mt-1 text-xs text-[#71858c]">Filtra las opciones de ejemplo.</p></div><button type="button" onClick={() => setFavoritesOnly(!favoritesOnly)} aria-pressed={favoritesOnly} className={secondary}><Heart size={16} fill={favoritesOnly ? "currentColor" : "none"} aria-hidden="true" /> Solo favoritas</button></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-semibold text-[#526e75]">Lugar<select className={field} value={place} onChange={(event) => setPlace(event.target.value)}><option value="all">Todos</option><option>Casa</option><option>Gimnasio</option></select></label>
            <label className="text-xs font-semibold text-[#526e75]">Nivel<select className={field} value={level} onChange={(event) => setLevel(event.target.value)}><option value="all">Todos</option><option>Principiante</option><option>Intermedio</option></select></label>
            <label className="text-xs font-semibold text-[#526e75]">Días<select className={field} value={days} onChange={(event) => setDays(event.target.value)}><option value="all">Todos</option>{[2, 3, 4].map((count) => <option key={count} value={count}>{count} días</option>)}</select></label>
            <label className="text-xs font-semibold text-[#526e75]">Material<select className={field} value={equipment} onChange={(event) => setEquipment(event.target.value)}><option value="all">Todos</option><option>Sin material</option><option>Mancuernas</option><option>Máquinas</option></select></label>
            <label className="text-xs font-semibold text-[#526e75]">Duración estimada<select className={field} value={duration} onChange={(event) => setDuration(event.target.value)}><option value="all">Todas</option><option value="45">Hasta 45 min</option><option value="60">Hasta 60 min</option><option value="90">Hasta 90 min</option></select></label>
            <label className="text-xs font-semibold text-[#526e75]">Procedencia<select className={field} value={origin} onChange={(event) => setOrigin(event.target.value)}><option value="all">Todas</option><option>Propuesta propia</option><option>Adaptación de estudio</option></select></label>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-sm text-[#647b82]">{filtered.length} {filtered.length === 1 ? "rutina de ejemplo" : "rutinas de ejemplo"}</p><button type="button" onClick={resetFilters} className={`text-sm font-semibold text-[#08786f] underline underline-offset-4 ${focus}`}>Limpiar filtros</button></div>
        </section>
        {filtered.length ? <div className="mt-5 space-y-5">{(["Casa", "Gimnasio"] as const).map((location) => {
          const items = filtered.filter((routine) => routine.place === location);
          if (!items.length) return null;
          const Icon = location === "Casa" ? House : Dumbbell;
          return <section key={location} className="rounded-[1.5rem] border border-[#dcebe7] bg-[#eef8f5] p-4 sm:p-5"><h2 className="flex items-center gap-2 text-lg font-semibold"><Icon size={20} aria-hidden="true" /> Entrenar en {location.toLowerCase()}</h2><div className="mt-4 grid gap-3 md:grid-cols-2">{items.map((routine) => <article key={routine.id} className="rounded-2xl border border-[#e1e9eb] bg-white p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-[#08786f]">{routine.level} · {routine.origin}</p><h3 className="mt-2 font-semibold">{routine.name}</h3></div><button type="button" aria-label={`${favorites.includes(routine.id) ? "Quitar" : "Añadir"} ${routine.name} ${favorites.includes(routine.id) ? "de" : "a"} favoritas`} aria-pressed={favorites.includes(routine.id)} onClick={() => toggleFavorite(routine.id)} className={`grid size-10 shrink-0 place-items-center rounded-full border border-[#e4e9e9] text-[#b6503c] hover:bg-[#fff1ed] ${focus}`}><Heart size={18} fill={favorites.includes(routine.id) ? "currentColor" : "none"} aria-hidden="true" /></button></div><p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#647b82]"><span>{routine.days} días</span><span>·</span><Clock3 size={14} aria-hidden="true" /><span>{routine.minutes} min estimados</span><span>·</span><span>{routine.equipment}</span></p><button type="button" onClick={() => { setSelected(routine.id); setMessage(""); }} className={`mt-5 ${secondary}`}>Ver rutina <ArrowRight size={16} aria-hidden="true" /></button></article>)}</div></section>;
        })}</div> : <div className="mt-5 rounded-2xl border border-[#e1e9eb] bg-white p-6"><p className="font-semibold">No hay rutinas con estos filtros.</p><p className="mt-2 text-sm text-[#647b82]">Prueba a cambiar o limpiar los filtros de ejemplo.</p></div>}
      </>}
    </div>
  </main>;
}
