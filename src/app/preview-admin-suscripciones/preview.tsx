"use client";

import { ArrowLeft, ChevronRight, CreditCard, Gift, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Plan = "Free" | "Mensual" | "Cada 3 meses" | "Anual";
type GiftExample = { months: number; timing: "En curso" | "Programado"; period: string };
type User = {
  id: string;
  name: string;
  email: string;
  plan: Plan;
  origin: string;
  renewal: string;
  autoRenew: boolean;
  gift: GiftExample | null;
};

const initialUsers: User[] = [
  { id: "alex", name: "Alex Martín", email: "alex@example.test", plan: "Free", origin: "Sin plan de pago", renewal: "No aplica", autoRenew: false, gift: null },
  { id: "dani", name: "Dani López", email: "dani@example.test", plan: "Mensual", origin: "Stripe · ejemplo", renewal: "18 dic 2026", autoRenew: true, gift: null },
  { id: "noa", name: "Noa García", email: "noa@example.test", plan: "Anual", origin: "Stripe · ejemplo", renewal: "22 ene 2027", autoRenew: true, gift: { months: 3, timing: "Programado", period: "Del 22 ene al 22 abr 2027" } },
  { id: "sam", name: "Sam Ruiz", email: "sam@example.test", plan: "Cada 3 meses", origin: "Stripe · ejemplo", renewal: "Termina el 3 ene 2027", autoRenew: false, gift: null },
  { id: "luz", name: "Luz Romero", email: "luz@example.test", plan: "Free", origin: "Sin plan de pago", renewal: "No aplica", autoRenew: false, gift: { months: 3, timing: "En curso", period: "Del 1 dic 2026 al 1 mar 2027" } },
  { id: "leo", name: "Leo Torres", email: "leo@example.test", plan: "Mensual", origin: "Asignación manual · ejemplo", renewal: "No comprobada", autoRenew: false, gift: null },
];
const plans: Plan[] = ["Free", "Mensual", "Cada 3 meses", "Anual"];
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const selectClass = "min-h-11 rounded-xl border border-[#dce8e7] bg-[#f8fbfa] px-3 text-sm text-[#173b44] outline-none focus:border-[#08786f]";

export function SubscriptionsPreview() {
  const [users, setUsers] = useState(initialUsers);
  const [query, setQuery] = useState("");
  const [planFilter, setPlanFilter] = useState("Todos");
  const [giftFilter, setGiftFilter] = useState("Todos");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedId) detailsRef.current?.scrollIntoView({ block: "start" });
  }, [selectedId]);

  const visible = users.filter((user) => {
    const term = query.trim().toLocaleLowerCase("es");
    const matchesText = [user.name, user.email].some((value) => value.toLocaleLowerCase("es").includes(term));
    const matchesPlan = planFilter === "Todos" || user.plan === planFilter;
    const matchesGift = giftFilter === "Todos" || (giftFilter === "Sin regalo" ? !user.gift : user.gift?.timing === giftFilter);
    return matchesText && matchesPlan && matchesGift;
  });
  const selected = users.find((user) => user.id === selectedId);
  const metrics = [
    { title: "Planes de pago en perfil", value: users.filter((user) => user.plan !== "Free").length, detail: "No confirma cobros", icon: CreditCard, tone: "bg-[#fff3e8] text-[#aa6b2a]" },
    { title: "Regalos en curso", value: users.filter((user) => user.gift?.timing === "En curso").length, detail: "Acceso de regalo en el ejemplo", icon: Gift, tone: "bg-[#f1eef9] text-[#7550a4]" },
    { title: "Regalos programados", value: users.filter((user) => user.gift?.timing === "Programado").length, detail: "Comienzan más adelante", icon: RefreshCw, tone: "bg-[#e7f6f3] text-[#08786f]" },
  ];

  const updateUser = (updated: User) => setUsers((current) => current.map((user) => user.id === updated.id ? updated : user));

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra de Suscripciones.</strong> Todo es ficticio. Las acciones solo se simulan aquí y se pierden al recargar; no se consultan ni modifican cuentas, pagos o Stripe.</div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5">
        <Link href="/preview-administracion" className={`inline-flex items-center gap-2 text-sm font-semibold text-[#315d5a] ${focus}`}><ArrowLeft size={17} /> Vista general de ejemplo</Link>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8e7] bg-white px-3 py-2 text-xs font-semibold text-[#526e75]"><ShieldCheck size={15} /> Vista de ejemplo</span>
      </header>

      <section className="mt-7">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Administración / Suscripciones</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Planes y regalos.</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#647b82]">Revisa los planes guardados en el perfil y los regalos, sin confundir el acceso con un cobro confirmado.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">{metrics.map(({ title, value, detail, icon: Icon, tone }) => <article key={title} className="rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5"><span className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span><p className="mt-4 text-sm text-[#647b82]">{title}</p><p className="mt-2 text-3xl font-semibold">{value}</p><p className="mt-2 text-xs text-[#71858c]">{detail}</p></article>)}</div>
        <p className="mt-4 rounded-xl border border-[#eadfcf] bg-[#fffaf3] px-4 py-3 text-xs leading-5 text-[#795d3e]">La sección actual muestra datos del perfil, no comprueba los cobros en Stripe. El origen y las situaciones de esta muestra son ilustrativos y habría que verificar qué datos pueden mostrarse en la aplicación real.</p>
      </section>

      <section className="mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-4 sm:p-5" aria-label="Buscar y filtrar suscripciones">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_190px]">
          <label className="relative"><span className="sr-only">Buscar por nombre o email</span><Search size={18} aria-hidden="true" className="absolute left-4 top-3.5 text-[#7b9699]" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre o email" className="min-h-11 w-full rounded-xl border border-[#dce8e7] bg-[#f8fbfa] pl-11 pr-4 text-sm outline-none focus:border-[#08786f]" /></label>
          <label className="sr-only" htmlFor="plan-filter">Filtrar por plan</label><select id="plan-filter" value={planFilter} onChange={(event) => setPlanFilter(event.target.value)} className={selectClass}><option value="Todos">Todos los planes</option>{plans.map((plan) => <option key={plan}>{plan}</option>)}</select>
          <label className="sr-only" htmlFor="gift-filter">Filtrar por regalo</label><select id="gift-filter" value={giftFilter} onChange={(event) => setGiftFilter(event.target.value)} className={selectClass}><option value="Todos">Todos los regalos</option><option>En curso</option><option>Programado</option><option>Sin regalo</option></select>
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-[1.5rem] border border-[#e1e9eb] bg-white" aria-label="Cartera de ejemplo">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf2f1] px-5 py-4"><div><h2 className="text-sm font-semibold">Cartera de ejemplo</h2><p className="mt-1 text-xs text-[#71858c]">Selecciona una persona para revisar su plan y regalos.</p></div><span className="text-xs text-[#71858c]">{visible.length} de {users.length} personas</span></div>
        {visible.length ? <ul className="divide-y divide-[#edf2f1]">{visible.map((user) => <li key={user.id}><button type="button" onClick={() => setSelectedId(user.id)} aria-label={`Ver suscripción de ${user.name}`} aria-pressed={selectedId === user.id} className={`flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-[#f8fbfa] sm:flex-nowrap ${selectedId === user.id ? "bg-[#f1f8f6]" : ""} ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-sm font-bold text-[#08786f]">{user.name[0]}</span><span className="min-w-[155px] flex-1"><span className="block text-sm font-semibold">{user.name}</span><span className="mt-1 block break-all text-xs text-[#71858c]">{user.email}</span></span><span className="rounded-full bg-[#f1f5f6] px-3 py-1.5 text-xs font-semibold text-[#526e75]">{user.plan}</span><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.gift ? "bg-[#f1eef9] text-[#7550a4]" : "bg-[#f8faf9] text-[#71858c]"}`}>{user.gift ? `Regalo ${user.gift.timing.toLowerCase()}` : "Sin regalo"}</span><ChevronRight size={17} aria-hidden="true" className="ml-auto text-[#91a5a9]" /></button></li>)}</ul> : <p className="px-5 py-10 text-center text-sm text-[#71858c]">No hay personas que coincidan con la búsqueda y los filtros.</p>}
      </section>

      {selected && <div ref={detailsRef}><SubscriptionDetails key={selected.id} user={selected} onClose={() => setSelectedId(null)} onUpdate={updateUser} /></div>}
    </div>
  </main>;
}

function SubscriptionDetails({ user, onClose, onUpdate }: { user: User; onClose: () => void; onUpdate: (user: User) => void }) {
  const [plan, setPlan] = useState<Plan>(user.plan);
  const [months, setMonths] = useState(3);
  const [confirmation, setConfirmation] = useState<"plan" | "gift" | "remove" | null>(null);
  const [notice, setNotice] = useState("");
  const giftNeedsReview = user.plan !== "Free" && !user.autoRenew;

  return <section className="mt-6 overflow-hidden rounded-[1.5rem] border border-[#b8d8d1] bg-white" aria-labelledby="subscription-details-title">
    <div className="flex flex-wrap items-start justify-between gap-4 bg-[#173b44] p-5 text-white sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a6eee0]">Ficha de ejemplo</p><h2 id="subscription-details-title" className="mt-1 text-xl font-semibold">{user.name}</h2><p className="mt-1 break-all text-xs text-[#c8dfdc]">{user.email}</p></div><button type="button" onClick={onClose} className={`inline-flex min-h-10 items-center gap-2 rounded-full border border-white/25 px-3 text-xs font-semibold ${focus}`}><X size={15} /> Cerrar ficha</button></div>
    <div className="p-5 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#f8fbfa] p-4"><p className="text-xs text-[#71858c]">Plan en perfil</p><p className="mt-2 text-sm font-semibold">{user.plan}</p><p className="mt-1 text-xs text-[#71858c]">{user.origin}</p></div>
        <div className="rounded-2xl bg-[#f8fbfa] p-4"><p className="text-xs text-[#71858c]">Renovación del ejemplo</p><p className="mt-2 text-sm font-semibold">{user.renewal}</p><p className="mt-1 text-xs text-[#71858c]">{user.autoRenew ? "Automática activada" : "Automática no indicada o desactivada"}</p></div>
        <div className="rounded-2xl bg-[#f8fbfa] p-4"><p className="text-xs text-[#71858c]">Regalo Premium</p><p className="mt-2 text-sm font-semibold">{user.gift ? user.gift.timing : "Sin regalo"}</p><p className="mt-1 text-xs text-[#71858c]">{user.gift ? `${user.gift.months} ${user.gift.months === 1 ? "mes" : "meses"} · ${user.gift.period}` : "No hay regalo en este ejemplo"}</p></div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#e1e9eb] p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Perfil</p><h3 className="mt-2 text-lg font-semibold">Cambiar plan manualmente</h3><p className="mt-2 text-xs leading-5 text-[#71858c]">Cambiar el plan del perfil no modifica ni cancela una suscripción en Stripe. Con un regalo activo o programado se bloquea este cambio en la muestra.</p><label className="mt-4 block text-xs font-semibold text-[#526e75]">Nuevo plan<select value={plan} onChange={(event) => { const next = plans.find((item) => item === event.target.value); if (next) setPlan(next); setConfirmation(null); }} disabled={Boolean(user.gift)} className={`mt-2 block w-full ${selectClass} disabled:opacity-50`}>{plans.map((item) => <option key={item}>{item}</option>)}</select></label><button type="button" onClick={() => { setNotice(""); setConfirmation("plan"); }} disabled={Boolean(user.gift) || plan === user.plan} className={`mt-4 min-h-11 rounded-full border border-[#b8d8d1] px-4 text-sm font-semibold text-[#08786f] disabled:opacity-50 ${focus}`}>Simular cambio de plan</button></section>
        <section className="rounded-2xl border border-[#e1e9eb] p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">Regalo Premium</p><h3 className="mt-2 text-lg font-semibold">{user.gift ? "Gestionar regalo" : "Regalar acceso"}</h3><p className="mt-2 text-xs leading-5 text-[#71858c]">En un plan de pago compatible, el regalo comienza después del periodo pagado. La renovación cancelada debe respetarse.</p>{user.gift ? <button type="button" onClick={() => { setNotice(""); setConfirmation("remove"); }} className={`mt-4 min-h-11 rounded-full border border-[#e4b7b2] px-4 text-sm font-semibold text-[#a23e38] ${focus}`}>Simular retirada</button> : <><div className="mt-4 flex flex-wrap items-end gap-3"><label className="text-xs font-semibold text-[#526e75]">Duración<select value={months} onChange={(event) => { setMonths(Number(event.target.value)); setConfirmation(null); }} disabled={giftNeedsReview} className={`mt-2 block ${selectClass} disabled:opacity-50`}><option value={1}>1 mes</option><option value={3}>3 meses</option><option value={6}>6 meses</option><option value={12}>12 meses</option></select></label><button type="button" onClick={() => { setNotice(""); setConfirmation("gift"); }} disabled={giftNeedsReview} className={`min-h-11 rounded-full bg-[#173b44] px-4 text-sm font-semibold text-white disabled:opacity-50 ${focus}`}>Simular regalo</button></div>{giftNeedsReview && <p className="mt-3 text-xs leading-5 text-[#98632e]">Este ejemplo representa un plan manual o una renovación desactivada; requiere revisión antes de asignar un regalo.</p>}</>}</section>
      </div>
      {confirmation && <div className="mt-4 rounded-2xl border border-[#eadfcf] bg-[#fffaf3] p-4"><p className="text-sm font-semibold text-[#795d3e]">{confirmation === "plan" ? `¿Simular el cambio de perfil a ${plan}?` : confirmation === "gift" ? `¿Simular un regalo de ${months} ${months === 1 ? "mes" : "meses"}?` : "¿Simular la retirada del regalo?"}</p><p className="mt-2 text-xs leading-5 text-[#795d3e]">{confirmation === "plan" ? "Solo cambia el ejemplo. Un cambio real del perfil no modifica Stripe." : confirmation === "gift" ? "La fecha y la compatibilidad de una asignación real deben verificarse; esta muestra no programa cobros." : "Si el regalo ya está en curso y la suscripción sigue activa, Stripe intentaría cobrar al retirarlo. Si la renovación está cancelada, se respeta. Si aún no empezó, se conserva el periodo pagado."}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => {
        if (confirmation === "plan") {
          onUpdate({ ...user, plan, origin: "Cambio manual · ejemplo", renewal: "No comprobada", autoRenew: false });
        } else if (confirmation === "gift") {
          onUpdate({ ...user, gift: { months, timing: user.plan === "Free" ? "En curso" : "Programado", period: user.plan === "Free" ? "Desde ahora · fechas simuladas" : "Tras el periodo pagado · fechas simuladas" } });
        } else {
          onUpdate({ ...user, gift: null });
        }
        setNotice("Acción simulada en esta muestra. No se ha modificado ninguna cuenta ni suscripción.");
        setConfirmation(null);
      }} className={`min-h-10 rounded-full bg-[#173b44] px-4 text-xs font-semibold text-white ${focus}`}>Confirmar simulación</button><button type="button" onClick={() => setConfirmation(null)} className={`min-h-10 rounded-full border border-[#d7c6ad] px-4 text-xs font-semibold text-[#795d3e] ${focus}`}>Volver</button></div></div>}
      {notice && <p role="status" className="mt-4 rounded-xl bg-[#f1f8f6] px-4 py-3 text-xs text-[#315d5a]">{notice}</p>}
    </div>
  </section>;
}
