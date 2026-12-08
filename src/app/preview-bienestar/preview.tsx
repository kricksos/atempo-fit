import { ClipboardList, HeartPulse } from "lucide-react";

import { ProgressCheckinForm } from "@/components/progress-checkin-form";

export function WellnessPreview() {
  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-6 text-[#172f3b] sm:px-7 sm:py-8">
    <div className="mx-auto max-w-5xl">
      <div role="note" className="rounded-2xl border border-[#d6e2e8] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra interactiva.</strong> Todo es ficticio: no consulta ni guarda información y no modifica ningún plan.</div>
      <header className="relative mt-5 overflow-hidden rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border border-white/10 shadow-[0_0_0_3rem_rgba(255,255,255,0.025),0_0_0_6rem_rgba(255,255,255,0.02)]" />
        <div className="relative"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#d3bfff]"><HeartPulse size={16} aria-hidden="true" /> Progreso · Bienestar</p><h1 className="mt-4 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">¿Cómo te encuentras?</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-[#d0e3e1]">Una pausa para registrar cómo te has sentido y cómo has seguido tu plan.</p></div>
      </header>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <ProgressCheckinForm latestCheckin={null} initialTargetWeightKg={null} latestMeasurement={null} previousMeasurement={null} primaryGoal="" activeInjuries={[]} activeFoodRestrictions={[]} mode="wellness" preview />
        <aside className="rounded-[1.5rem] border border-[#e1e7eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6 lg:sticky lg:top-5">
          <span className="grid size-11 place-items-center rounded-2xl bg-[#f1eafb] text-[#7550a4]"><ClipboardList size={20} aria-hidden="true" /></span>
          <h2 className="mt-4 text-lg font-semibold">Un momento para ti</h2><p className="mt-2 text-sm leading-6 text-[#647b82]">Tus respuestas ayudan a poner tu progreso en contexto. No son una valoración médica.</p>
          <div className="mt-4 border-t border-[#edf1f2] pt-4 text-xs leading-5 text-[#71858c]">Guardar una revisión no cambia automáticamente tu entrenamiento ni tu dieta.</div>
        </aside>
      </div>
    </div>
  </main>;
}
