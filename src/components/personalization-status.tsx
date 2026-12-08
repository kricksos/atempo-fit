"use client";

import { ShieldCheck, Utensils } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { foodRestrictionOptions } from "@/lib/food-restrictions";
import { injuryOptions } from "@/lib/injuries";

type PersonalizationStatusProps = { initialInjuries: string[]; initialFoodRestrictions: string[]; readOnly?: boolean; preview?: boolean };

function withoutNone(values: string[]) {
  return values.filter((value) => value !== "Ninguna");
}

export function PersonalizationStatus({ initialInjuries, initialFoodRestrictions, readOnly = false, preview = false }: PersonalizationStatusProps) {
  const router = useRouter();
  const [injuries, setInjuries] = useState(withoutNone(initialInjuries));
  const [foodRestrictions, setFoodRestrictions] = useState(withoutNone(initialFoodRestrictions));
  const [message, setMessage] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [revision, setRevision] = useState(0);
  const saving = useRef(false);
  const pending = useRef(false);

  function toggle(value: string, values: string[], setValues: (nextValues: string[]) => void) {
    setValues(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
    setRevision((current) => current + 1);
  }

  const save = useEffectEvent(async () => {
    if (saving.current) {
      pending.current = true;
      return;
    }
    saving.current = true;
    setMessage(null);
    try {
      const response = await fetch("/api/profile/restrictions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foodRestrictions, injuries }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setMessage(typeof data.error === "string" ? `No se han guardado estos cambios: ${data.error}` : "No se han guardado estos cambios. Inténtalo de nuevo.");
        return;
      }
      router.refresh();
    } catch (error) {
      console.error("No se pudieron guardar las restricciones", error);
      setMessage("No se han guardado estos cambios. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      saving.current = false;
      if (pending.current) {
        pending.current = false;
        void save();
      }
    }
  });

  useEffect(() => {
    if (readOnly || preview || (revision === 0 && retry === 0)) return;

    const saveTimer = window.setTimeout(() => {
      void save();
    }, 500);
    return () => window.clearTimeout(saveTimer);
  }, [revision, readOnly, preview, retry]);

  return (
    <section className="rounded-[1.5rem] border border-[#e1e7eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6" aria-labelledby="personalization-title">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">03 · Tu perfil</p>
      <h3 id="personalization-title" className="mt-2 text-xl font-semibold">Lesiones y restricciones</h3>
      <p className="mt-2 text-sm leading-6 text-[#647b82]">Solo cambia estas opciones si tu situación ha cambiado.</p>
      <div className="mt-4 rounded-xl border border-[#ead9ba] bg-[#fff9ef] p-3 text-xs leading-5 text-[#775a32]">{preview ? "En la aplicación actual, estos cambios" : "Estos cambios"} se guardan automáticamente y por separado de la revisión. Pueden requerir revisar tu rutina o dieta: el plan no se adapta automáticamente al marcarlos.</div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{([
        { label: "Lesiones", icon: ShieldCheck, options: injuryOptions, selected: injuries, setSelected: setInjuries },
        { label: "Alergias o intolerancias", icon: Utensils, options: foodRestrictionOptions, selected: foodRestrictions, setSelected: setFoodRestrictions },
      ] as const).map(({ label, icon: Icon, options, selected, setSelected }) => <fieldset key={label} className="min-w-0 rounded-2xl border border-[#e1e7eb] p-4">
        <legend className="sr-only">{label}</legend><p aria-hidden="true" className="flex items-center gap-2 text-sm font-semibold"><Icon size={17} className="text-[#7550a4]" />{label}</p>
        <p className="mt-2 text-xs text-[#71858c]">{selected.length ? selected.join(" · ") : "Ninguna seleccionada"}</p>
        <div className="mt-3 flex flex-wrap gap-2">{options.filter((option) => option !== "Ninguna").map((option) => <button key={option} type="button" disabled={readOnly} aria-pressed={selected.includes(option)} onClick={() => toggle(option, selected, setSelected)} className={`min-h-10 rounded-full border px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7550a4] disabled:cursor-not-allowed disabled:opacity-50 ${selected.includes(option) ? "border-[#7550a4] bg-[#f1eafb] text-[#60418a]" : "border-[#e1e7eb] bg-white text-[#526e75] hover:bg-[#f7f6fc]"}`}>{option}</button>)}</div>
      </fieldset>)}</div>
      {message && <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-sm font-semibold text-[#a64e3c]"><p>{message}</p><button type="button" onClick={() => setRetry((current) => current + 1)} className="min-h-10 rounded-full border border-[#a64e3c] px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7550a4]">Volver a intentar</button></div>}
    </section>
  );
}