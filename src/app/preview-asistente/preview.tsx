"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";

import { AssistantChat } from "@/components/assistant-chat";

export function AssistantPreview() {
  const [simulateError, setSimulateError] = useState(false);

  async function simulatedResponse() {
    if (simulateError) throw new Error("No he podido responder ahora. Inténtalo de nuevo.");
    return "Esta es una respuesta de ejemplo. En la aplicación, aquí aparecerá la respuesta del asistente.";
  }

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div className="rounded-2xl border border-[#f1dfbf] bg-[#fff8ed] px-4 py-3 text-sm leading-6 text-[#765b31]"><strong>Muestra local de diseño.</strong> Las respuestas son ficticias: no se envían mensajes ni datos a ningún servicio.</div>
      <header className="mt-5 flex items-center gap-3 border-b border-[#dce7e6] pb-5"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold">Atempo Fit</span><span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79]">Tu espacio personal · muestra</span></span></header>
      <section className="py-9">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">Una ayuda cuando la necesites</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Tu asistente</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-[#647b82]">Una propuesta para hacer más clara y cómoda la conversación desde el dashboard.</p>
        <label className="mt-5 inline-flex items-center gap-2 text-sm text-[#526e75]"><input type="checkbox" checked={simulateError} onChange={(event) => setSimulateError(event.target.checked)} /> Simular un error de respuesta</label>
      </section>
    </div>
    <AssistantChat initialOpen requestResponse={simulatedResponse} />
  </main>;
}
