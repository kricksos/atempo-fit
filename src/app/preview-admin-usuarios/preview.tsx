"use client";

import { Apple, ArrowLeft, ChevronRight, Download, Dumbbell, LockKeyhole, Search, ShieldCheck, SlidersHorizontal, Trash2, UserRound, Users, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type User = {
  id: string;
  name: string;
  email: string;
  goal: string;
  diet: string;
  weight: string;
  plan: string;
  complete: boolean;
  blocked?: boolean;
  joined: string;
  lastAccess: string;
};

const initialUsers: User[] = [
  { id: "alex", name: "Alex Martín", email: "alex@example.test", goal: "Ganar masa muscular", diet: "Omnívoro", weight: "75", plan: "Free", complete: true, joined: "2 dic 2026", lastAccess: "Hoy" },
  { id: "dani", name: "Dani López", email: "dani@example.test", goal: "Perder grasa", diet: "Vegetariano", weight: "68", plan: "Mensual", complete: false, joined: "28 nov 2026", lastAccess: "Hace 2 días" },
  { id: "noa", name: "Noa García", email: "noa@example.test", goal: "Mejorar salud general", diet: "Vegano", weight: "", plan: "Anual", complete: true, joined: "22 nov 2026", lastAccess: "Hace 5 días" },
  { id: "sam", name: "Sam Ruiz", email: "sam@example.test", goal: "Ganar masa muscular", diet: "Omnívoro", weight: "80", plan: "Cada 3 meses", complete: false, joined: "17 nov 2026", lastAccess: "Sin actividad" },
];
const goals = ["Ganar masa muscular", "Perder grasa", "Recomposición corporal", "Mantener peso", "Mejorar rendimiento", "Mejorar salud general"];
const diets = ["Omnívoro", "Vegetariano", "Vegano", "Otra"];
const plans = ["Free", "Mensual", "Cada 3 meses", "Anual", "Starter", "Pro", "Elite"];
const restrictions = ["Intolerancia a la lactosa", "Intolerancia al gluten", "Alergia a huevos", "Alergia a frutos secos", "Alergia a soja", "Alergia a mariscos"];
const injuries = ["Ninguna", "Lesión de hombro", "Lesión de rodilla", "Lesión de espalda", "Lesión de codo", "Lesión de tobillo", "Lesión de cuello", "Lesión de muñeca"];
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const field = "mt-2 min-h-11 w-full rounded-xl border border-[#dce8e7] bg-white px-3 text-sm text-[#173b44] outline-none focus:border-[#08786f]";

export function UsersPreview() {
  const [users, setUsers] = useState(initialUsers);
  const [query, setQuery] = useState("");
  const [statuses, setStatuses] = useState<string[]>([]);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const detailsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedId) detailsRef.current?.scrollIntoView({ block: "start" });
  }, [selectedId]);

  const toggle = (values: string[], value: string) => values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
  const visible = users.filter((user) => {
    const term = query.trim().toLocaleLowerCase("es");
    const matchesText = [user.name, user.email, user.goal].some((value) => value.toLocaleLowerCase("es").includes(term));
    return matchesText && (!statuses.length || statuses.includes(user.complete ? "Completo" : "Pendiente")) &&
      (!selectedGoals.length || selectedGoals.includes(user.goal));
  });
  const selected = users.find((user) => user.id === selectedId);
  const availableGoals = [...new Set(users.map((user) => user.goal))].sort();

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra de Usuarios.</strong> Todo es ficticio: los cambios solo se simulan en esta página y se pierden al recargar. No se consultan ni modifican datos reales.</div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5">
        <Link href="/preview-administracion" className={`inline-flex items-center gap-2 text-sm font-semibold text-[#315d5a] ${focus}`}><ArrowLeft size={17} /> Vista general de ejemplo</Link>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8e7] bg-white px-3 py-2 text-xs font-semibold text-[#526e75]"><ShieldCheck size={15} /> Vista de ejemplo</span>
      </header>

      <section className="mt-7 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Administración / Personas</p><h1 className="mt-2 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Tus usuarios.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-[#647b82]">Encuentra una persona, revisa su ficha y accede a sus opciones de gestión.</p></div>
        <div className="rounded-2xl border border-[#dce8e7] bg-white px-4 py-3 text-sm"><span className="font-semibold text-[#08786f]">{visible.length}</span><span className="text-[#71858c]"> de {users.length} usuarios</span></div>
      </section>

      <section className="mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-4 sm:p-5" aria-label="Buscar y filtrar usuarios">
        <div className="flex flex-wrap gap-3">
          <label className="relative min-w-[220px] flex-1"><span className="sr-only">Buscar por nombre, email u objetivo</span><Search size={18} aria-hidden="true" className="absolute left-4 top-3.5 text-[#7b9699]" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, email u objetivo" className="min-h-12 w-full rounded-xl border border-[#dce8e7] bg-[#f8fbfa] pl-11 pr-4 text-sm outline-none focus:border-[#08786f]" /></label>
          <details className="relative"><summary className={`flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl border border-[#dce8e7] px-4 text-sm font-semibold text-[#315d5a] ${focus}`}><SlidersHorizontal size={16} /> Filtros {statuses.length + selectedGoals.length > 0 && <span className="rounded-full bg-[#e7f6f3] px-2 py-0.5 text-xs">{statuses.length + selectedGoals.length}</span>}</summary>
            <div className="absolute right-0 z-10 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#dce8e7] bg-white p-4 shadow-xl">
              <fieldset><legend className="text-xs font-bold uppercase tracking-wide text-[#71858c]">Planificación</legend><div className="mt-3 space-y-2">{["Completo", "Pendiente"].map((status) => <label key={status} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={statuses.includes(status)} onChange={() => setStatuses(toggle(statuses, status))} className="size-4 accent-[#08786f]" /> {status}</label>)}</div></fieldset>
              <fieldset className="mt-5 border-t border-[#edf2f1] pt-4"><legend className="text-xs font-bold uppercase tracking-wide text-[#71858c]">Objetivo</legend><div className="mt-3 space-y-2">{availableGoals.map((goal) => <label key={goal} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selectedGoals.includes(goal)} onChange={() => setSelectedGoals(toggle(selectedGoals, goal))} className="size-4 accent-[#08786f]" /> {goal}</label>)}</div></fieldset>
              <button type="button" onClick={() => { setStatuses([]); setSelectedGoals([]); }} className={`mt-4 text-xs font-semibold text-[#08786f] ${focus}`}>Limpiar filtros</button>
            </div>
          </details>
          <details className="relative"><summary className={`flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl border border-[#dce8e7] px-4 text-sm font-semibold text-[#315d5a] ${focus}`}><Download size={16} /> Exportar</summary><div className="absolute right-0 z-10 mt-2 w-44 rounded-2xl border border-[#dce8e7] bg-white p-2 shadow-xl">{["CSV", "Excel", "Resumen PDF"].map((format) => <button key={format} type="button" onClick={() => setNotice(`Exportación ${format} simulada: no se ha descargado ningún archivo.`)} className={`block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-[#f1f8f6] ${focus}`}>{format}</button>)}</div></details>
        </div>
        {notice && <p role="status" className="mt-3 rounded-xl bg-[#f1f8f6] px-4 py-3 text-xs text-[#315d5a]">{notice}</p>}
      </section>

      <section className="mt-4 overflow-hidden rounded-[1.5rem] border border-[#e1e9eb] bg-white" aria-label="Directorio de usuarios">
        <div className="flex items-center gap-3 border-b border-[#edf2f1] px-5 py-4"><span className="grid size-10 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><Users size={18} /></span><div><h2 className="text-sm font-semibold">Directorio</h2><p className="mt-1 text-xs text-[#71858c]">Selecciona una ficha para ver sus opciones.</p></div></div>
        {visible.length ? <ul className="divide-y divide-[#edf2f1]">{visible.map((user) => <li key={user.id}><button type="button" onClick={() => { setSelectedId(user.id); setNotice(""); }} aria-label={`Ver ficha de ${user.name}`} aria-pressed={selectedId === user.id} className={`flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-[#f8fbfa] sm:flex-nowrap ${selectedId === user.id ? "bg-[#f1f8f6]" : ""} ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-sm font-bold text-[#08786f]">{user.name[0]}</span><span className="min-w-[160px] flex-1"><span className="block text-sm font-semibold">{user.name}</span><span className="mt-1 block break-all text-xs text-[#71858c]">{user.email}</span></span><span className="w-full text-xs text-[#71858c] sm:w-40">{user.goal}</span><span className="rounded-full bg-[#f1f5f6] px-3 py-1.5 text-xs font-semibold text-[#526e75]">{user.plan}</span><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.complete ? "bg-[#eef8f5] text-[#08786f]" : "bg-[#fff5e9] text-[#98632e]"}`}>{user.complete ? "Plan completo" : "Plan pendiente"}</span>{user.blocked && <span className="rounded-full bg-[#fff1e9] px-3 py-1.5 text-xs font-semibold text-[#99522e]">Bloqueado</span>}<ChevronRight size={17} aria-hidden="true" className="ml-auto text-[#91a5a9]" /></button></li>)}</ul> : <p className="px-5 py-10 text-center text-sm text-[#71858c]">No hay usuarios que coincidan con la búsqueda y los filtros.</p>}
      </section>

      {selected && <div ref={detailsRef}><UserDetails key={selected.id} user={selected} onClose={() => setSelectedId(null)} onSave={(updated) => setUsers((current) => current.map((user) => user.id === updated.id ? { ...updated, blocked: user.blocked } : user))} onBlock={(blocked) => setUsers((current) => current.map((user) => user.id === selected.id ? { ...user, blocked } : user))} onDelete={() => { setUsers((current) => current.filter((user) => user.id !== selected.id)); setSelectedId(null); setNotice("Eliminación simulada: se retiró la ficha de ejemplo, no una cuenta real."); }} /></div>}
    </div>
  </main>;
}

function UserDetails({ user, onClose, onSave, onBlock, onDelete }: { user: User; onClose: () => void; onSave: (user: User) => void; onBlock: (blocked: boolean) => void; onDelete: () => void }) {
  const [draft, setDraft] = useState(user);
  const [message, setMessage] = useState("");
  const [injury, setInjury] = useState("Ninguna");
  const [food, setFood] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<"rutina" | "dieta" | null>(null);
  const [accountAction, setAccountAction] = useState<"block" | "delete" | null>(null);
  const [deleteEmail, setDeleteEmail] = useState("");
  const update = (changes: Partial<User>) => { setDraft((current) => ({ ...current, ...changes })); setMessage(""); };

  return <section className="mt-6 overflow-hidden rounded-[1.5rem] border border-[#b8d8d1] bg-white" aria-labelledby="selected-user-title">
    <div className="flex flex-wrap items-start justify-between gap-4 bg-[#173b44] p-5 text-white sm:p-6"><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-2xl bg-white/10 text-[#a6eee0]"><UserRound size={22} /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a6eee0]">Ficha de ejemplo</p><h2 id="selected-user-title" className="mt-1 text-xl font-semibold">{user.name}</h2><p className="mt-1 text-xs text-[#c8dfdc]">{user.email}</p></div></div><button type="button" onClick={onClose} className={`inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-2 text-xs font-semibold ${focus}`}><X size={15} /> Cerrar ficha</button></div>
    <div className="p-5 sm:p-6"><div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#71858c]"><span>Alta: <strong className="text-[#315d5a]">{user.joined}</strong></span><span>Último acceso: <strong className="text-[#315d5a]">{user.lastAccess}</strong></span><span>Planificación: <strong className="text-[#315d5a]">{user.complete ? "Completa" : "Pendiente"}</strong></span><span>Acceso: <strong className={user.blocked ? "text-[#99522e]" : "text-[#315d5a]"}>{user.blocked ? "Bloqueado" : "Sin bloqueo"}</strong></span></div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-2xl border border-[#e1e9eb] bg-[#f8fbfa] p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Perfil</p><h3 className="mt-2 text-lg font-semibold">Datos personales y plan</h3><p className="mt-1 text-xs leading-5 text-[#71858c]">El correo y la contraseña no se modifican desde aquí.</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-[#526e75]">Nombre<input className={field} value={draft.name} onChange={(event) => update({ name: event.target.value })} /></label><label className="text-xs font-semibold text-[#526e75]">Objetivo<select className={field} value={draft.goal} onChange={(event) => update({ goal: event.target.value })}>{goals.map((goal) => <option key={goal}>{goal}</option>)}</select></label><label className="text-xs font-semibold text-[#526e75]">Alimentación<select className={field} value={draft.diet} onChange={(event) => update({ diet: event.target.value })}>{diets.map((diet) => <option key={diet}>{diet}</option>)}</select></label><label className="text-xs font-semibold text-[#526e75]">Peso objetivo (kg)<input className={field} value={draft.weight} onChange={(event) => update({ weight: event.target.value })} inputMode="decimal" placeholder="Opcional" /></label><label className="text-xs font-semibold text-[#526e75]">Plan activo<select className={field} value={draft.plan} onChange={(event) => update({ plan: event.target.value })}>{plans.map((plan) => <option key={plan}>{plan}</option>)}</select></label></div><p className="mt-4 text-xs leading-5 text-[#98632e]">Cambiar el plan del perfil no cancela ni modifica una suscripción en Stripe.</p><button type="button" onClick={() => { onSave(draft); setMessage("Cambios simulados en la muestra; no se ha modificado ninguna cuenta."); }} className={`mt-4 min-h-11 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white ${focus}`}>Guardar cambios</button></section>
        <section className="rounded-2xl border border-[#e1e9eb] p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Planificación</p><h3 className="mt-2 text-lg font-semibold">Regenerar planes</h3><p className="mt-2 text-sm leading-6 text-[#71858c]">En la aplicación, estas acciones crean una nueva versión con el perfil actual y archivan la anterior.</p><div className="mt-4 grid gap-2">{(["rutina", "dieta"] as const).map((type) => <button key={type} type="button" onClick={() => setConfirm(type)} className={`flex min-h-11 items-center gap-2 rounded-xl border border-[#dce8e7] px-4 text-sm font-semibold text-[#315d5a] hover:bg-[#f1f8f6] ${focus}`}>{type === "rutina" ? <Dumbbell size={17} /> : <Apple size={17} />} Regenerar {type}</button>)}</div>{confirm && <div className="mt-4 rounded-xl bg-[#fff5e9] p-3 text-sm text-[#795d3e]"><p>¿Simular la regeneración de la {confirm}?</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => { setMessage(`Regeneración de ${confirm} simulada; no se ha creado ningún plan.`); setConfirm(null); }} className={`rounded-full bg-[#173b44] px-3 py-2 text-xs font-semibold text-white ${focus}`}>Confirmar simulación</button><button type="button" onClick={() => setConfirm(null)} className={`rounded-full border border-[#d7c6ad] px-3 py-2 text-xs font-semibold ${focus}`}>Cancelar</button></div></div>}</section>
      </div>
      <details className="mt-4 rounded-2xl border border-[#e1e9eb] p-5"><summary className={`cursor-pointer text-sm font-semibold text-[#173b44] ${focus}`}>Alergias, intolerancias y lesiones · datos ficticios</summary><div className="mt-4"><fieldset><legend className="text-xs font-semibold text-[#526e75]">Restricciones alimentarias</legend><div className="mt-3 grid gap-2 sm:grid-cols-2">{restrictions.map((item) => <label key={item} className="flex items-center gap-2 text-sm text-[#526e75]"><input type="checkbox" checked={food.includes(item)} onChange={() => setFood(food.includes(item) ? food.filter((value) => value !== item) : [...food, item])} className="size-4 accent-[#08786f]" />{item}</label>)}</div></fieldset><label className="mt-4 block max-w-xs text-xs font-semibold text-[#526e75]">Lesiones o molestias<select className={field} value={injury} onChange={(event) => setInjury(event.target.value)}>{injuries.map((item) => <option key={item}>{item}</option>)}</select></label><button type="button" onClick={() => setMessage("Restricciones simuladas; no se han guardado datos reales.")} className={`mt-4 min-h-11 rounded-full border border-[#b8d8d1] px-4 text-sm font-semibold text-[#08786f] ${focus}`}>Guardar restricciones</button></div></details>
      <section className="mt-4 rounded-2xl border border-[#eadbd4] bg-[#fffcfa] p-5" aria-labelledby="account-actions-title">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a46144]">Gestión de cuenta · muestra</p>
        <h3 id="account-actions-title" className="mt-2 text-lg font-semibold">Acceso y eliminación</h3>
        <p className="mt-2 text-sm leading-6 text-[#71858c]">El bloqueo se puede revertir. La eliminación real sería permanente y requerirá revisar sus datos y suscripción antes de implementarla.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => { setAccountAction("block"); setDeleteEmail(""); }} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d6b7a9] px-4 text-sm font-semibold text-[#854d37] ${focus}`}><LockKeyhole size={16} /> {user.blocked ? "Desbloquear usuario" : "Bloquear usuario"}</button>
          <button type="button" onClick={() => { setAccountAction("delete"); setDeleteEmail(""); }} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e4b7b2] px-4 text-sm font-semibold text-[#a23e38] ${focus}`}><Trash2 size={16} /> Eliminar cuenta</button>
        </div>
        {accountAction === "block" && <div className="mt-4 rounded-xl border border-[#eadbd4] bg-white p-4"><p className="text-sm font-semibold text-[#854d37]">{user.blocked ? "Desbloquear" : "Bloquear"} a {user.name}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">Acción simulada. El bloqueo no cancela ni modifica una suscripción; antes de implementarlo habrá que definir cómo se gestionan las sesiones abiertas.</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => { const blocked = !user.blocked; onBlock(blocked); setAccountAction(null); setMessage(`${blocked ? "Bloqueo" : "Desbloqueo"} simulado; no se ha modificado ninguna cuenta.`); }} className={`min-h-10 rounded-full bg-[#854d37] px-4 text-xs font-semibold text-white ${focus}`}>Confirmar {user.blocked ? "desbloqueo" : "bloqueo"} simulado</button><button type="button" onClick={() => setAccountAction(null)} className={`min-h-10 rounded-full border border-[#eadbd4] px-4 text-xs font-semibold ${focus}`}>Volver</button></div></div>}
        {accountAction === "delete" && <div className="mt-4 rounded-xl border border-[#e4b7b2] bg-white p-4"><p className="text-sm font-semibold text-[#a23e38]">Eliminar a {user.name} · simulación</p><p className="mt-2 text-xs leading-5 text-[#71858c]">Una eliminación real sería irreversible. Borrar una cuenta actualmente no cancela automáticamente los cobros de Stripe; el tratamiento de la suscripción está pendiente de decidir.</p><label className="mt-4 block text-xs font-semibold text-[#526e75]">Escribe el correo de ejemplo para confirmar: {user.email}<input className={field} value={deleteEmail} onChange={(event) => setDeleteEmail(event.target.value)} autoComplete="off" /></label><div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={deleteEmail !== user.email} onClick={onDelete} className={`min-h-10 rounded-full bg-[#a23e38] px-4 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 ${focus}`}>Confirmar eliminación simulada</button><button type="button" onClick={() => { setAccountAction(null); setDeleteEmail(""); }} className={`min-h-10 rounded-full border border-[#eadbd4] px-4 text-xs font-semibold ${focus}`}>Volver</button></div></div>}
      </section>
      {message && <p role="status" className="mt-4 rounded-xl bg-[#f1f8f6] px-4 py-3 text-sm text-[#315d5a]">{message}</p>}
    </div>
  </section>;
}
