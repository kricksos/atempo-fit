"use client";

import { ArrowRight, Check, ClipboardList, Dumbbell, LockKeyhole, RotateCcw, Utensils } from "lucide-react";
import { useState } from "react";

import { EquipmentSelector } from "@/components/equipment-selector";
import { QuestionnaireOption, QuestionnaireShell, QuestionnaireStep, questionnaireFocus, questionnairePrimary, questionnaireSecondary } from "@/components/questionnaire-workspace";
import { foodRestrictionOptions } from "@/lib/food-restrictions";
import { trainingPlaces } from "@/lib/training-place";

type Mode = "workout" | "nutrition" | "general";
type Step = "goal" | "place" | "equipment" | "foodRestrictions" | "decision";
const goals = ["Ganar masa muscular", "Perder grasa", "Recomposición corporal", "Mantener peso", "Mejorar rendimiento", "Mejorar salud general"];
const modes = [
  { value: "workout" as const, title: "Solo entrenamiento", description: "Revisa tu rutina, disponibilidad y material sin cambiar tu dieta.", icon: Dumbbell },
  { value: "nutrition" as const, title: "Solo alimentación", description: "Revisa tu dieta y restricciones alimentarias sin cambiar tu rutina.", icon: Utensils },
  { value: "general" as const, title: "Entrenamiento y alimentación", description: "Revisa ambas partes de tu plan.", icon: ClipboardList },
];

export function PlanReviewPreview() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [premium, setPremium] = useState(true);
  const [notice, setNotice] = useState("");
  const [index, setIndex] = useState(0);
  const [goal, setGoal] = useState("Mantener peso");
  const [place, setPlace] = useState("Gimnasio");
  const [equipment, setEquipment] = useState<string[]>([]);
  const [restrictions, setRestrictions] = useState<string[]>(["Ninguna"]);
  const [decision, setDecision] = useState("");
  const [finished, setFinished] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const steps: Step[] = ["goal", ...(mode !== "nutrition" ? ["place" as const, ...(place === "Casa" ? ["equipment" as const] : [])] : []), ...(mode !== "workout" ? ["foodRestrictions" as const] : []), "decision"];
  const step = steps[index];
  const currentMode = modes.find((item) => item.value === mode);
  const valid = step === "equipment" ? equipment.length > 0 : step === "foodRestrictions" ? restrictions.length > 0 : step === "decision" ? !!decision : true;

  function chooseMulti(value: string, selected: string[], setSelected: (values: string[]) => void, none: string) {
    if (value === none) {
      setSelected([none]);
      return;
    }
    setSelected(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected.filter((item) => item !== none), value]);
  }

  function restart() {
    setMode(null);
    setIndex(0);
    setGoal("Mantener peso");
    setPlace("Gimnasio");
    setEquipment([]);
    setRestrictions(["Ninguna"]);
    setDecision("");
    setFinished(false);
    setConfirmed(false);
    setNotice("");
  }

  const heading: Record<Step, { title: string; description: string }> = {
    goal: { title: "¿Sigues con el mismo objetivo?", description: "Si algo ha cambiado, puedes elegir otro objetivo." },
    place: { title: "¿Dónde entrenas ahora?", description: "Elige un lugar para ver cómo se adapta la muestra." },
    equipment: { title: "¿Qué material tienes en casa?", description: "Marca el material disponible o elige «Sin material»." },
    foodRestrictions: { title: "¿Qué alergias o intolerancias debemos tener en cuenta?", description: "Selecciona opciones ficticias para probar el diseño." },
    decision: { title: "¿Qué te gustaría hacer ahora?", description: "Elige cómo continuar. En esta muestra nada se guarda ni se modifica." },
  };
  const choiceName = mode === "workout" ? "rutina" : mode === "nutrition" ? "alimentación" : "plan";
  const decisions = [`Mantener mi ${choiceName}`, `Actualizar mi ${choiceName}`];
  const note = <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra de revisión.</strong> Contiene algunas preguntas de ejemplo y datos ficticios. No consulta, guarda ni modifica planes o información personal.</div>;

  return <QuestionnaireShell badge={mode ? "Revisión de ejemplo" : "Tu planificación"} note={note}>
    {!mode ? <section className="py-8 sm:py-12">
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]">Actualización de tu plan</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">¿Qué quieres revisar?</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-[#647b82]">Elige qué parte quieres actualizar. La otra conservará su versión actual.</p>
      <div className="mt-5 flex flex-wrap items-center gap-2 text-sm"><span className="text-[#647b82]">Acceso de ejemplo:</span>{[true, false].map((value) => <button key={String(value)} type="button" aria-pressed={premium === value} onClick={() => { setPremium(value); setNotice(""); }} className={`rounded-full border px-3 py-2 text-xs font-semibold ${premium === value ? "border-[#08786f] bg-[#eef9f6] text-[#08786f]" : "border-[#dce7e6] bg-white text-[#526e75]"} ${questionnaireFocus}`}>{value ? "Premium" : "Free"}</button>)}</div>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {modes.map((item) => {
          const locked = !premium && item.value !== "workout";
          return <button type="button" key={item.value} onClick={() => { if (locked) { setNotice("En este ejemplo, esta opción requiere Premium. No se abre ningún pago."); return; } setMode(item.value); }} className={`flex min-h-52 flex-col rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 text-left hover:border-[#9dc9bf] ${questionnaireFocus}`}>
            <span className="flex items-center justify-between gap-2"><span className="grid size-11 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><item.icon size={20} aria-hidden="true" /></span>{locked && <span className="inline-flex items-center gap-1 rounded-full bg-[#f1ecff] px-3 py-1 text-xs font-semibold text-[#6a52a3]"><LockKeyhole size={13} aria-hidden="true" /> Premium</span>}</span>
            <span className="mt-4 font-semibold">{item.title}</span><span className="mt-2 text-sm leading-6 text-[#647b82]">{item.description}</span><span className="mt-auto flex items-center gap-2 pt-4 text-sm font-semibold text-[#08786f]">{locked ? "Ver Premium" : "Continuar"} <ArrowRight size={16} aria-hidden="true" /></span>
          </button>;
        })}
      </div>
      {notice && <p role="status" className="mt-4 rounded-xl bg-[#f1ecff] px-4 py-3 text-sm text-[#604b92]">{notice}</p>}
      <p className="mt-5 text-sm leading-6 text-[#647b82]">Si cambias tu objetivo, puede que la parte que no actualices también necesite una revisión.</p>
    </section> : finished ? <section className="mx-auto max-w-2xl py-10 sm:py-16">
      <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><Check size={22} aria-hidden="true" /></span>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#08786f]">Revisión de ejemplo</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">{confirmed ? "Ejemplo completado" : "Tus respuestas están listas"}</h1>
      <p className="mt-4 text-sm leading-7 text-[#647b82]">{confirmed ? "No se ha guardado ninguna respuesta ni se ha modificado ningún plan." : "En el flujo real se mostraría la propuesta correspondiente antes de confirmar. Esta pantalla solo ilustra el diseño."}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">{[["Revisión", currentMode?.title ?? ""], ["Objetivo de ejemplo", goal], ["Elección", decision]].map(([label, value]) => <div key={label} className="rounded-2xl border border-[#e1e9eb] bg-white p-4"><p className="text-xs text-[#71858c]">{label}</p><p className="mt-2 text-sm font-semibold">{value}</p></div>)}</div>
      <div className="mt-6 flex flex-wrap gap-3">{!confirmed && <button type="button" onClick={() => setConfirmed(true)} className={questionnairePrimary}>Simular confirmación <ArrowRight size={16} aria-hidden="true" /></button>}<button type="button" onClick={restart} className={questionnaireSecondary}><RotateCcw size={16} aria-hidden="true" /> Volver a empezar</button></div>
    </section> : <QuestionnaireStep category={`${currentMode?.title} · Paso ${index + 1} de ${steps.length}`} title={heading[step].title} description={heading[step].description} progress={Math.round(((index + 1) / steps.length) * 100)} preview onBack={() => setIndex(index - 1)} onNext={() => index === steps.length - 1 ? setFinished(true) : setIndex(index + 1)} backDisabled={index === 0} nextDisabled={!valid} nextLabel={index === steps.length - 1 ? "Ver resumen de ejemplo" : "Siguiente"}>
      {step === "goal" && <div className="mt-6 grid gap-2 sm:grid-cols-2">{goals.map((value) => <QuestionnaireOption key={value} label={value} selected={goal === value} onSelect={() => setGoal(value)} />)}</div>}
      {step === "place" && <div className="mt-6 grid gap-2 sm:grid-cols-2">{trainingPlaces.map((item) => <QuestionnaireOption key={item.value} label={item.value} selected={place === item.value} onSelect={() => { if (place !== item.value) setEquipment([]); setPlace(item.value); }} description={item.description} />)}</div>}
      {step === "equipment" && <EquipmentSelector selected={equipment} onSelect={(value) => chooseMulti(value, equipment, setEquipment, "Sin material")} variant="questionnaire" />}
      {step === "foodRestrictions" && <div className="mt-6 grid gap-2 sm:grid-cols-2">{foodRestrictionOptions.map((value) => <QuestionnaireOption key={value} label={value} selected={restrictions.includes(value)} onSelect={() => chooseMulti(value, restrictions, setRestrictions, "Ninguna")} />)}</div>}
      {step === "decision" && <div className="mt-6 grid gap-2 sm:grid-cols-2">{decisions.map((value) => <QuestionnaireOption key={value} label={value} selected={decision === value} onSelect={() => setDecision(value)} />)}</div>}
    </QuestionnaireStep>}
  </QuestionnaireShell>;
}
