"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { NavigationLink } from "@/components/navigation-control";
import { PlanPreparationLayout, preparationPrimary, preparationSecondary } from "@/components/plan-preparation-layout";

type Props = { isAuthenticated: boolean };

const stages = [
  "Revisando tu punto de partida...",
  "Preparando una rutina adaptada...",
  "Calculando tus calorías y macronutrientes...",
  "Ajustando la propuesta a tu disponibilidad...",
  "Organizando tu seguimiento...",
];

const highlights = [
  ["Objetivo", "Una dirección clara para tu progreso"],
  ["Entrenamiento", "Una frecuencia que encaja contigo"],
  ["Nutrición", "Una referencia inicial adaptada"],
  ["Seguimiento", "Una forma sencilla de ver tus avances"],
];

export function OnboardingPreparation({ isAuthenticated }: Props) {
  const [stageIndex, setStageIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIndex((current) => {
        if (current >= stages.length - 1) {
          window.clearInterval(timer);
          setCompleted(true);
          return current;
        }
        return current + 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return <PlanPreparationLayout
    state={completed ? "ready" : "loading"}
    title={completed ? "Un plan que empieza contigo." : "Estamos preparando tu propuesta."}
    description={completed ? "Hemos preparado una primera orientación a partir de tus objetivos, tu disponibilidad y tu forma de entrenar." : stages[stageIndex]}
    aside={<><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Resumen Atempo Fit</p><h2 className="mt-2 text-xl font-semibold tracking-tight">Pensado para tu semana.</h2><div className="mt-5 space-y-3">{highlights.map(([label, value]) => <div key={label} className="rounded-xl bg-white p-4"><p className="text-xs text-[#647b82]">{label}</p><p className="mt-1 text-sm font-semibold">{value}</p></div>)}</div></>}
  >
    {completed && <div className="mt-6 flex flex-wrap items-center gap-3">{isAuthenticated ? <NavigationLink href="/dashboard" kind="dashboard" className={preparationSecondary}>Continuar a mi dashboard</NavigationLink> : <Link href="/register" className={preparationPrimary}>Desbloquear mi planificación <ArrowRight size={17} aria-hidden="true" /></Link>}{!isAuthenticated && <Link href="/login" className="text-sm font-semibold text-[#08786f] underline underline-offset-4">Ya tengo una cuenta</Link>}</div>}
  </PlanPreparationLayout>;
}
