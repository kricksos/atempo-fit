"use client";

import { ArrowLeft, CalendarClock, Check, CreditCard, Gift, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type Example = "free" | "paid";
type GiftStatus = "none" | "pending" | "active";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const examples = {
  free: { name: "Alex", plan: "Free", detail: "Sin suscripción de pago" },
  paid: { name: "Dani", plan: "Mensual", detail: "Suscripción de pago activa" },
} as const;

export function SubscriptionPreview() {
  const [example, setExample] = useState<Example>("paid");
  const [paid, setPaid] = useState(true);
  const [autoRenew, setAutoRenew] = useState(true);
  const [months, setMonths] = useState(3);
  const [gift, setGift] = useState<GiftStatus>("none");
  const [message, setMessage] = useState("");
  const user = examples[example];
  const duration = `${months} ${months === 1 ? "mes" : "meses"}`;

  function chooseExample(next: Example) {
    setExample(next);
    setPaid(next === "paid");
    setAutoRenew(next === "paid");
    setGift("none");
    setMessage("");
  }

  function assignGift() {
    setGift(paid ? "pending" : "active");
    setMessage(paid ? "Regalo pendiente en esta simulación." : "Regalo activado en esta simulación.");
  }

  function finishPaidPeriod() {
    setPaid(false);
    setGift("active");
    setMessage("Simulación: terminó el periodo pagado y empezó el regalo.");
  }

  function removeGift() {
    setGift("none");
    setMessage("Regalo retirado en esta simulación.");
  }

  function cancelRenewal() {
    setAutoRenew(false);
    setMessage("Simulación: renovación cancelada. El regalo se conserva.");
  }

  function finishGift() {
    setGift("none");
    setPaid(autoRenew);
    setMessage(autoRenew
      ? "Simulación: terminó el regalo y el siguiente cobro se realizó correctamente."
      : "Simulación: terminó el regalo y el usuario volvió a Free.");
  }

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra interactiva.</strong> Usuarios y acciones ficticios: no se consultan ni modifican datos, pagos o suscripciones reales.</div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5">
        <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Administración · muestra</span></span></div>
        <Link href="/preview-administracion" className={`inline-flex items-center gap-2 rounded-full border border-[#dce8e7] bg-white px-3 py-2 text-xs font-semibold text-[#526e75] hover:bg-[#f1f8f6] ${focus}`}><ArrowLeft size={15} aria-hidden="true" /> Vista general</Link>
      </header>

      <section className="relative mt-6 overflow-hidden rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border border-white/10 shadow-[0_0_0_3rem_rgba(255,255,255,0.025),0_0_0_6rem_rgba(255,255,255,0.02)]" />
        <div className="relative"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a6eee0]">Suscripciones · propuesta</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Un regalo que espera su momento.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-[#d0e3e1]">Concede acceso Premium durante el tiempo que elijas. Si la persona ya paga, el regalo empieza al terminar su periodo pagado y, después, se reanuda el cobro salvo que cancele.</p></div>
      </section>

      <div className="mt-7 grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <section className="rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="example-users-title">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Personas de ejemplo</p>
          <h2 id="example-users-title" className="mt-2 text-xl font-semibold">Elige un usuario</h2>
          <p className="mt-2 text-sm leading-6 text-[#71858c]">Prueba cómo cambia el regalo según su situación.</p>
          <div className="mt-5 space-y-2">{(Object.keys(examples) as Example[]).map((key) => {
            const item = examples[key];
            return <button key={key} type="button" aria-pressed={example === key} onClick={() => chooseExample(key)} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${example === key ? "border-[#75bdb0] bg-[#f1f8f6]" : "border-[#edf2f1] hover:bg-[#f7faf9]"} ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-sm font-bold text-[#08786f]">{item.name[0]}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{item.name}</span><span className="mt-1 block text-xs text-[#71858c]">{item.detail}</span></span>{example === key && <Check size={17} className="text-[#08786f]" aria-hidden="true" />}</button>;
          })}</div>
          <div className="mt-5 rounded-2xl bg-[#f5f8f8] p-4 text-xs leading-5 text-[#526e75]"><ShieldCheck size={18} className="mb-2 text-[#08786f]" aria-hidden="true" /><strong className="text-[#173b44]">Sin cobrar durante el regalo.</strong> La suscripción se mantiene y el cobro se intenta de nuevo al terminar, salvo que se cancele.</div>
        </section>

        <section className="rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="gift-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Acceso de cortesía</p><h2 id="gift-title" className="mt-2 text-xl font-semibold">Regalar Premium a {user.name}</h2><p className="mt-2 text-sm leading-6 text-[#71858c]">Un acceso gratuito independiente de su plan de pago.</p></div><span className="grid size-11 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><Gift size={20} aria-hidden="true" /></span></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#edf2f1] p-4"><p className="text-xs text-[#71858c]">Plan de pago</p><p className="mt-2 text-sm font-semibold">{paid ? `${user.plan} · periodo pagado` : autoRenew ? `${user.plan} · cobro programado` : "Sin suscripción activa"}</p><p className="mt-1 text-xs leading-5 text-[#71858c]">{paid ? (autoRenew ? "Renovación activa." : "Renovación cancelada; conserva el periodo pagado.") : autoRenew ? "Se intentará el cobro al finalizar el regalo." : "No hay renovación de pago."}</p></div>
            <div className="rounded-2xl border border-[#edf2f1] p-4"><p className="text-xs text-[#71858c]">Regalo</p><p className="mt-2 text-sm font-semibold">{gift === "none" ? "Sin regalo" : gift === "pending" ? `${duration} · pendiente` : `${duration} · activo`}</p><p className="mt-1 text-xs leading-5 text-[#71858c]">{gift === "pending" ? "Empieza al terminar el periodo pagado." : gift === "active" ? "Acceso Premium de cortesía." : "Puedes asignar uno a continuación."}</p></div>
          </div>
          {gift === "none" ? <div className="mt-5 rounded-2xl bg-[#f5f8f8] p-4">
            <label htmlFor="gift-duration" className="block text-sm font-semibold">Duración del regalo</label>
            <div className="mt-2 flex flex-wrap items-end gap-3"><select id="gift-duration" value={months} onChange={(event) => setMonths(Number(event.target.value))} className={`min-h-11 min-w-36 rounded-xl border border-[#dce8e7] bg-white px-3 text-sm text-[#173b44] ${focus}`}><option value={1}>1 mes</option><option value={3}>3 meses</option><option value={6}>6 meses</option><option value={12}>12 meses</option></select><button type="button" onClick={assignGift} className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#173b44] px-4 text-sm font-semibold text-white hover:bg-[#24525b] ${focus}`}><Gift size={16} aria-hidden="true" /> Asignar regalo</button></div>
            <p className="mt-3 text-xs leading-5 text-[#526e75]">{paid ? "Empezará al terminar el periodo ya pagado; después se intentará reanudar el cobro si no cancela." : "Empezará al asignarlo. Al terminar, volverá a Free si no tiene acceso de pago válido."}</p>
          </div> : <div className="mt-5 rounded-2xl border border-[#cce8df] bg-[#f1f8f6] p-4">
            <div className="flex items-start gap-3"><CalendarClock size={19} className="mt-0.5 shrink-0 text-[#08786f]" aria-hidden="true" /><div><p className="text-sm font-semibold text-[#173b44]">{gift === "pending" ? "El regalo está esperando" : "El regalo está en marcha"}</p><p className="mt-1 text-xs leading-5 text-[#526e75]">{gift === "pending" ? "Empezará al terminar el periodo ya pagado, aunque la persona no haya cancelado." : autoRenew ? "Al terminar se intentará el siguiente cobro, salvo que la persona cancele la renovación." : "Al terminar, la persona volverá a Free si no tiene una suscripción de pago válida."}</p></div></div>
            <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={gift === "pending" ? finishPaidPeriod : finishGift} className={`min-h-10 rounded-xl bg-[#173b44] px-3 text-xs font-semibold text-white hover:bg-[#24525b] ${focus}`}>{gift === "pending" ? "Simular fin del periodo pagado" : autoRenew ? "Simular fin y cobro correcto" : "Simular fin del regalo"}</button>{autoRenew && <button type="button" onClick={cancelRenewal} className={`min-h-10 rounded-xl border border-[#badbd2] bg-white px-3 text-xs font-semibold text-[#315d5a] hover:bg-[#f7faf9] ${focus}`}>Simular cancelación</button>}{(gift === "pending" || !autoRenew) && <button type="button" onClick={removeGift} className={`min-h-10 rounded-xl border border-[#badbd2] bg-white px-3 text-xs font-semibold text-[#315d5a] hover:bg-[#f7faf9] ${focus}`}>Retirar regalo</button>}</div>
          </div>}
          {message && <p role="status" className="mt-4 text-sm font-semibold text-[#08786f]">{message}</p>}
        </section>
      </div>

      <section className="my-7 flex items-start gap-3 rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5">
        <CreditCard size={19} className="mt-0.5 shrink-0 text-[#08786f]" aria-hidden="true" /><div><h2 className="text-sm font-semibold">Si decide suscribirse durante el regalo</h2><p className="mt-1 text-xs leading-5 text-[#71858c]">La propuesta es permitirle contratar antes y programar el inicio del cobro para cuando termine el regalo. Esta muestra no crea pagos ni modifica Stripe.</p></div>
      </section>
    </div>
  </main>;
}
