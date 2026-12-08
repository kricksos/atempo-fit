"use client";

import { ArrowRight, CalendarDays, Check, ChevronDown, ClipboardList, Dumbbell, HeartPulse, Lightbulb, Sparkles } from "lucide-react";
import { useState } from "react";

type Detail = "medidas" | "bienestar" | "entrenamiento";
type DataState = "completo" | "parcial" | "vacio";
type Choice = "dos" | "tres" | "revisar";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
const card = "min-w-0 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6";
const textButton = `inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#375dac] hover:text-[#254685] ${focus}`;
const choices = [
  { id: "dos", title: "Valorar 2 días", description: "Me vendría mejor una rutina con menos días." },
  { id: "tres", title: "Mantener 3 días", description: "Mi rutina encaja; estas semanas fueron distintas." },
  { id: "revisar", title: "Aún no lo sé", description: "Quiero revisar mi disponibilidad primero." },
] as const;

const choiceOutcomes: Record<Choice, { title: string; text: string }> = {
  dos: { title: "Podrías explorar una rutina de 2 días", text: "En una versión real podrías revisar una alternativa antes de decidir si quieres activarla. Tu rutina actual se mantendría hasta que confirmases un cambio." },
  tres: { title: "No necesitas cambiar tu rutina", text: "Puedes mantener tu plan actual y volver a revisar tus registros más adelante. Una semana distinta no implica que debas cambiar nada." },
  revisar: { title: "Puedes decidirlo más adelante", text: "Revisar tu horario y tus preferencias podría ayudarte a decidir. No se modificaría tu rutina por consultar esta opción." },
};

export function AnalysisExample({ onNavigate }: { onNavigate: (view: Detail) => void }) {
  const [dataState, setDataState] = useState<DataState>("completo");
  const [showTrainingEvidence, setShowTrainingEvidence] = useState(false);
  const [showWellnessEvidence, setShowWellnessEvidence] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [showLimitations, setShowLimitations] = useState(false);

  function changeDataState(next: DataState) {
    setDataState(next);
    setShowTrainingEvidence(false);
    setShowWellnessEvidence(false);
    setShowOptions(false);
    setChoice(null);
  }

  return <div className="space-y-4">
    <div role="group" aria-label="Estado de los datos de ejemplo" className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#dce9e7] bg-white p-3">
      <span className="px-1 text-xs font-semibold text-[#526e75]">Probar la vista:</span>
      {([{ id: "completo", label: "Con registros" }, { id: "parcial", label: "Datos incompletos" }, { id: "vacio", label: "Sin registros" }] as const).map((item) => <button key={item.id} type="button" aria-pressed={dataState === item.id} onClick={() => changeDataState(item.id)} className={`min-h-10 rounded-full border px-4 text-xs font-semibold ${dataState === item.id ? "border-[#375dac] bg-[#edf2ff] text-[#375dac]" : "border-[#e1e9eb] text-[#647b82]"} ${focus}`}>{item.label}</button>)}
    </div>

    <section className="relative overflow-hidden rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border border-white/10 shadow-[0_0_0_3rem_rgba(255,255,255,0.025),0_0_0_6rem_rgba(255,255,255,0.02)]" />
      <div className="relative max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b6caff]">Análisis y ajustes · ejemplo</p><h3 className="mt-3 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">Tu plan, en la vida real.</h3><p className="mt-3 text-sm leading-6 text-[#d0e3e1]">Un espacio para entender tus registros y valorar si tu plan sigue encajando contigo.</p></div>
      <div className="relative mt-6 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"><span className="mt-0.5 text-[#a6eee0]"><Lightbulb size={18} aria-hidden="true" /></span><p className="text-sm leading-6 text-[#e1efed]">{dataState === "completo" ? "Hemos preparado dos situaciones de ejemplo para revisar. Tú decides si quieres hacer algo." : dataState === "parcial" ? "Con información incompleta no siempre es posible sacar una conclusión. Te mostramos qué falta." : "Cuando tengas registros, aquí podrás revisar lo que reflejan y decidir si necesitas hacer algo."}</p></div>
    </section>

    {dataState === "completo" && <>
      <div className="flex flex-wrap items-end justify-between gap-3 pt-2"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Tu análisis de ejemplo</p><h3 className="mt-2 text-xl font-semibold">Dos cosas que podrías revisar</h3><p className="mt-1 text-sm leading-6 text-[#71858c]">No son problemas ni indicaciones automáticas: son puntos de partida.</p></div><span className="rounded-full bg-[#edf2ff] px-3 py-1.5 text-xs font-semibold text-[#375dac]">Datos ficticios</span></div>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><Dumbbell size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Rutina y disponibilidad</p><h3 className="mt-2 text-xl font-semibold">¿Tus días de entrenamiento siguen encajando?</h3></div></div><span className="rounded-full bg-[#f2f7f5] px-3 py-1.5 text-xs font-semibold text-[#526e75]">Últimas 3 semanas</span></div>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-[#526e75]">Tu rutina de ejemplo prevé 3 sesiones por semana. En 2 de las últimas 3 semanas registraste 2 sesiones.</p>
        <div className="mt-4 rounded-2xl bg-[#f4f9f7] p-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[#08786f]">Por qué puede ser útil revisarlo</p><p className="mt-2 text-sm leading-6 text-[#526e75]">Si tu disponibilidad ha cambiado, puedes valorar una rutina con menos días. Si tu plan sigue encajando, no tienes que cambiarlo.</p></div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1"><button type="button" onClick={() => setShowTrainingEvidence(!showTrainingEvidence)} aria-expanded={showTrainingEvidence} className={textButton}>{showTrainingEvidence ? "Ocultar datos" : "Ver los datos"} <ChevronDown size={16} className={showTrainingEvidence ? "rotate-180" : ""} aria-hidden="true" /></button><button type="button" onClick={() => setShowOptions(!showOptions)} aria-expanded={showOptions} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] ${focus}`}>{showOptions ? "Cerrar opciones" : "Revisar mis opciones"} <ArrowRight size={16} aria-hidden="true" /></button></div>
        {showTrainingEvidence && <div className="mt-4 rounded-2xl border border-[#dcece8] p-4"><p className="text-sm font-semibold">Sesiones registradas frente a las previstas</p><div className="mt-3 grid grid-cols-3 gap-2">{[{ label: "Hace 2 semanas", done: 2 }, { label: "Semana anterior", done: 2 }, { label: "Esta semana", done: 3 }].map((item) => <div key={item.label} className="rounded-xl bg-[#f4f9f7] p-3"><p className="text-xs leading-5 text-[#71858c]">{item.label}</p><p className="mt-1 text-lg font-semibold">{item.done} <span className="text-xs font-normal text-[#71858c]">/ 3</span></p></div>)}</div><p className="mt-3 text-xs leading-5 text-[#71858c]">Solo contamos sesiones registradas. Una sesión no registrada no significa necesariamente que no hayas entrenado.</p></div>}
        {showOptions && <div className="mt-4 rounded-2xl border border-[#dce9e7] bg-[#fbfdfc] p-4"><p className="text-sm font-semibold">¿Cómo ves tus próximos días?</p><p className="mt-1 text-xs leading-5 text-[#71858c]">Elige una opción para ver cómo podría ayudarte la aplicación. Esta prueba no cambia tu rutina.</p><div role="group" aria-label="Opciones de disponibilidad de ejemplo" className="mt-3 grid gap-2 md:grid-cols-3">{choices.map((item) => <button key={item.id} type="button" onClick={() => setChoice(item.id)} aria-pressed={choice === item.id} className={`min-h-20 rounded-xl border p-3 text-left ${choice === item.id ? "border-[#78b9a9] bg-[#edf8f4]" : "border-[#e2ece9] bg-white hover:bg-[#f4f9f7]"} ${focus}`}><span className="block text-sm font-semibold">{item.title}</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">{item.description}</span></button>)}</div>{choice && <div aria-live="polite" className="mt-3 rounded-xl bg-white p-4"><p className="flex items-center gap-2 text-sm font-semibold text-[#08786f]"><Check size={16} aria-hidden="true" />{choiceOutcomes[choice].title}</p><p className="mt-2 text-sm leading-6 text-[#526e75]">{choiceOutcomes[choice].text}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">Es solo una demostración: no se crea ni se activa ninguna rutina.</p></div>}</div>}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f3eefb] text-[#7550a4]"><HeartPulse size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">Bienestar y entrenamiento</p><h3 className="mt-2 text-xl font-semibold">Un vistazo a cómo te has sentido</h3></div></div><span className="rounded-full bg-[#f7f4fb] px-3 py-1.5 text-xs font-semibold text-[#7550a4]">Últimas revisiones</span></div>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-[#526e75]">En tu última revisión de ejemplo valoraste tu sueño con un 3/5; en la anterior, con un 4/5.</p>
        <div className="mt-4 rounded-2xl bg-[#f8f6fc] p-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7550a4]">Por qué puede ser útil revisarlo</p><p className="mt-2 text-sm leading-6 text-[#526e75]">Puedes consultar tus revisiones y entrenamientos recientes para recordar cómo te has encontrado. Un cambio entre dos puntuaciones no explica su causa ni indica por sí solo que debas ajustar el plan.</p></div>
        <div className="mt-3 flex flex-wrap gap-x-5"><button type="button" onClick={() => setShowWellnessEvidence(!showWellnessEvidence)} aria-expanded={showWellnessEvidence} className={textButton}>{showWellnessEvidence ? "Ocultar datos" : "Ver los datos"} <ChevronDown size={16} className={showWellnessEvidence ? "rotate-180" : ""} aria-hidden="true" /></button><button type="button" onClick={() => onNavigate("bienestar")} className={textButton}>Abrir mi bienestar <ArrowRight size={16} aria-hidden="true" /></button><button type="button" onClick={() => onNavigate("entrenamiento")} className={textButton}>Ver entrenamiento <ArrowRight size={16} aria-hidden="true" /></button></div>
        {showWellnessEvidence && <div className="mt-4 rounded-2xl border border-[#e8e5f1] p-4"><p className="text-sm font-semibold">Lo que registraste en las revisiones de ejemplo</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{[{ label: "Semana anterior", sleep: 4, energy: 3 }, { label: "Esta semana", sleep: 3, energy: 4 }].map((item) => <div key={item.label} className="rounded-xl bg-[#f8f6fc] p-3"><p className="text-xs font-semibold text-[#7550a4]">{item.label}</p><p className="mt-2 text-sm text-[#526e75]">Sueño {item.sleep}/5 · Energía {item.energy}/5</p></div>)}</div><p className="mt-3 text-xs leading-5 text-[#71858c]">Son puntuaciones personales, no una valoración médica. Si tienes molestias o dudas de salud, consulta con un profesional.</p></div>}
      </section>

      <section className="rounded-[1.5rem] border border-[#eedfca] bg-[#fffaf3] p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex max-w-2xl items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff0d9] text-[#a6672a]"><Sparkles size={20} aria-hidden="true" /></span><div><h3 className="text-lg font-semibold">Tu decisión, siempre</h3><p className="mt-2 text-sm leading-6 text-[#71858c]">Una señal no es una orden. Puedes consultar los datos, mantener lo que haces o revisar una alternativa.</p></div></div><button type="button" onClick={() => setShowLimitations(!showLimitations)} aria-expanded={showLimitations} className={textButton}>{showLimitations ? "Ocultar explicación" : "Cómo se construye el análisis"} <ChevronDown size={16} className={showLimitations ? "rotate-180" : ""} aria-hidden="true" /></button></div>{showLimitations && <p className="mt-4 rounded-2xl bg-white p-4 text-sm leading-6 text-[#526e75]">Esta muestra usa datos inventados y reglas ilustrativas. En una versión real habría que comprobar que existen registros suficientes y que la comparación es válida. No se deducirían causas, diagnósticos ni cambios de carga o dieta automáticamente.</p>}</section>
    </>}

    {dataState === "parcial" && <section className={card}><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff4e8] text-[#a6672a]"><ClipboardList size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a6672a]">Ejemplo con información incompleta</p><h3 className="mt-2 text-xl font-semibold">Todavía no podemos comparar tu rutina</h3><p className="mt-3 max-w-2xl text-sm leading-6 text-[#526e75]">Hay sesiones registradas en este ejemplo, pero falta un objetivo semanal para el periodo. Sin él no podemos compararlas con lo previsto.</p><div className="mt-4 rounded-2xl bg-[#fffaf3] p-4"><p className="text-sm font-semibold">Lo que sí puedes hacer</p><p className="mt-2 text-sm leading-6 text-[#71858c]">Consulta tus sesiones o revisa tu rutina. No necesitas completar todos los datos para usar la aplicación.</p></div><button type="button" onClick={() => onNavigate("entrenamiento")} className={`mt-2 ${textButton}`}>Ver entrenamiento <ArrowRight size={16} aria-hidden="true" /></button></div></div></section>}

    {dataState === "vacio" && <section className={card}><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#edf2ff] text-[#375dac]"><CalendarDays size={20} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#375dac]">Sin registros · ejemplo</p><h3 className="mt-2 text-xl font-semibold">Todavía no hay nada que analizar</h3><p className="mt-3 max-w-2xl text-sm leading-6 text-[#526e75]">Cuando registres entrenamientos o revisiones de bienestar, podrás consultar aquí lo que reflejan. No necesitas completar todo para empezar.</p><div className="mt-2 flex flex-wrap gap-x-5"><button type="button" onClick={() => onNavigate("entrenamiento")} className={textButton}>Explorar entrenamiento <ArrowRight size={16} aria-hidden="true" /></button><button type="button" onClick={() => onNavigate("bienestar")} className={textButton}>Explorar bienestar <ArrowRight size={16} aria-hidden="true" /></button></div></div></div></section>}
    <p className="text-xs leading-5 text-[#71858c]">Datos y situaciones ficticios. Esta propuesta no consulta tu cuenta, no guarda decisiones y no modifica ningún plan.</p>
  </div>;
}
