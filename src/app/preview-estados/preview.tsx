"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { secondaryStateActionClass, secondaryStates, SecondaryStateLayout, type SecondaryStateKind } from "@/components/secondary-state";

const states = [
  { id: "session", tab: "Sin sesión" },
  { id: "profile", tab: "Perfil pendiente" },
  { id: "workout", tab: "Sin ejercicios" },
] as const satisfies ReadonlyArray<{ id: SecondaryStateKind; tab: string }>;

export function StatesPreview() {
  const [selected, setSelected] = useState<(typeof states)[number]["id"]>("session");
  const [message, setMessage] = useState("");
  const state = secondaryStates[selected];

  return <SecondaryStateLayout kind={selected} intro={<>
      <div role="note" className="rounded-2xl border border-[#d4dfcb] bg-white px-4 py-3 text-xs leading-5 text-[#52644f]">
        <strong>Muestra de diseño.</strong> Cambia entre los estados para compararlos. Los botones son de ejemplo y no consultan ni modifican datos.
      </div>
      <div role="group" aria-label="Estados de ejemplo" className="mt-4 flex flex-wrap gap-2">
        {states.map((item) => <button key={item.id} type="button" aria-pressed={selected === item.id} onClick={() => { setSelected(item.id); setMessage(""); }} className={`min-h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08786f] ${selected === item.id ? "border-[#08786f] bg-[#08786f] text-white" : "border-[#d6e5e2] bg-white text-[#315d5a]"}`}>{item.tab}</button>)}
      </div>
    </>}
    action={<button type="button" onClick={() => setMessage("Acción de ejemplo: no se ha navegado ni modificado ningún dato.")} className={secondaryStateActionClass}>{state.action} <ArrowRight size={16} aria-hidden="true" /></button>}
    notice={message && <p role="status" className="mt-4 text-sm text-[#526e75]">{message}</p>}
  />;
}
