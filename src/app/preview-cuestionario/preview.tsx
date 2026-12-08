"use client";

import { ClipboardList, RotateCcw } from "lucide-react";
import { useState } from "react";

import { EquipmentSelector } from "@/components/equipment-selector";
import { QuestionnaireOption, QuestionnaireShell, QuestionnaireStep, questionnaireFocus, questionnaireSecondary } from "@/components/questionnaire-workspace";
import { trainingPlaces } from "@/lib/training-place";

type QuestionId = "goal" | "target" | "place" | "equipment";
type Question = { id: QuestionId; category: string; title: string; description: string };

const questions: Question[] = [
  { id: "goal", category: "Tu punto de partida", title: "¿Cuál es tu objetivo principal?", description: "Elegiremos el punto de partida que mejor encaja contigo." },
  { id: "target", category: "Tu punto de partida", title: "¿A qué peso te gustaría llegar?", description: "Es opcional. Tu objetivo también puede ser sentirte mejor y rendir más." },
  { id: "place", category: "Tu entrenamiento", title: "¿Dónde entrenas habitualmente?", description: "Si entrenas en casa, después podrás indicar tu material." },
  { id: "equipment", category: "Tu entrenamiento", title: "¿Qué material tienes en casa?", description: "Marca el material básico del que dispones o elige «Sin material»." },
];
const goals = ["Ganar masa muscular", "Perder grasa", "Recomposición corporal", "Mantener peso", "Mejorar rendimiento", "Mejorar salud general"];

export function QuestionnairePreview() {
  const [index, setIndex] = useState(0);
  const [goal, setGoal] = useState("");
  const [target, setTarget] = useState("");
  const [place, setPlace] = useState("");
  const [equipment, setEquipment] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const visible = questions.filter((question) => question.id !== "equipment" || place !== "Gimnasio");
  const question = visible[index];
  const valid = question.id === "goal" ? !!goal : question.id === "target" ? !target || Number(target) > 0 : question.id === "place" ? !!place : equipment.length > 0;
  const progress = Math.round(((index + 1) / visible.length) * 100);

  function chooseEquipment(value: string) {
    if (value === "Sin material") {
      setEquipment(["Sin material"]);
      return;
    }
    setEquipment((previous) => previous.includes(value) ? previous.filter((item) => item !== value) : [...previous.filter((item) => item !== "Sin material"), value]);
  }

  function restart() {
    setIndex(0);
    setGoal("");
    setTarget("");
    setPlace("");
    setEquipment([]);
    setFinished(false);
  }

  return <QuestionnaireShell badge={finished ? "Ejemplo completado" : `Ejemplo ${index + 1} de ${visible.length}`} note={<div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]"><strong className="text-[#173b44]">Muestra del cuestionario.</strong> Solo incluye algunas preguntas de ejemplo; usa datos ficticios. No se guarda ni modifica tu perfil.</div>}>
      {finished ? <section className="mx-auto max-w-2xl py-10 sm:py-16">
        <span className="grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><ClipboardList size={22} aria-hidden="true" /></span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#08786f]">Fin de la muestra</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-5xl">Este es solo un comienzo.</h1>
        <p className="mt-4 text-sm leading-7 text-[#647b82]">El cuestionario real contiene más preguntas. Esta muestra no crea un plan ni guarda respuestas.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">{[["Objetivo", goal], ["Peso objetivo", target ? `${target} kg` : "Sin indicar"], ["Lugar", place], ...(place === "Casa" ? [["Material", equipment.join(", ")]] : [])].map(([label, value]) => <div key={label} className="rounded-2xl border border-[#e1e9eb] bg-white p-4"><p className="text-xs text-[#71858c]">{label}</p><p className="mt-2 break-words text-sm font-semibold">{value}</p></div>)}</div>
        <button type="button" onClick={restart} className={`mt-6 ${questionnaireSecondary}`}><RotateCcw size={16} aria-hidden="true" /> Volver a empezar</button>
      </section> : <QuestionnaireStep category={question.category} title={question.title} description={question.description} progress={progress} preview onBack={() => setIndex(index - 1)} onNext={() => index === visible.length - 1 ? setFinished(true) : setIndex(index + 1)} backDisabled={index === 0} nextDisabled={!valid} nextLabel={index === visible.length - 1 ? "Ver resumen de ejemplo" : "Siguiente"}>
        {question.id === "goal" && <div className="mt-6 grid gap-2 sm:grid-cols-2">{goals.map((value) => <QuestionnaireOption key={value} label={value} selected={goal === value} onSelect={() => setGoal(value)} />)}</div>}
        {question.id === "target" && <div className="mt-6 max-w-xs"><label htmlFor="example-target" className="text-sm font-semibold">Peso objetivo <span className="font-normal text-[#71858c]">(opcional)</span></label><div className="mt-2 flex items-center rounded-xl border border-[#dce6e8] bg-white pr-4 focus-within:border-[#08786f]"><input id="example-target" type="number" min="1" value={target} onChange={(event) => setTarget(event.target.value)} placeholder="Ejemplo" className={`min-h-12 w-full rounded-xl bg-transparent px-4 text-sm outline-none ${questionnaireFocus}`} /><span className="text-sm text-[#71858c]">kg</span></div><p className="mt-2 text-xs leading-5 text-[#71858c]">Puedes continuar sin responder.</p></div>}
        {question.id === "place" && <div className="mt-6 grid gap-2 sm:grid-cols-2">{trainingPlaces.map((item) => <QuestionnaireOption key={item.value} label={item.value} selected={place === item.value} onSelect={() => { if (place !== item.value) setEquipment([]); setPlace(item.value); }} description={item.description} />)}</div>}
        {question.id === "equipment" && <EquipmentSelector selected={equipment} onSelect={chooseEquipment} variant="questionnaire" />}
      </QuestionnaireStep>}
  </QuestionnaireShell>;
}
