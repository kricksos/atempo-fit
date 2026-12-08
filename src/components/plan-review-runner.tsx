"use client";

import { NavigationLink } from "@/components/navigation-control";
import { PlanPreparationLayout, preparationSecondary } from "@/components/plan-preparation-layout";
import { WorkoutGenerationRunner } from "@/components/workout-generation-runner";
import { useEffect, useRef, useState } from "react";

type PlanType = "nutrition" | "workout";

const content: Record<PlanType, { title: string; stages: string[]; success: string; dashboardTab: string }> = {
  nutrition: {
    title: "Actualizando tu dieta",
    stages: ["Revisando tus intolerancias...", "Preparando comidas compatibles...", "Calculando tus cantidades...", "Guardando tu nueva dieta..."],
    success: "Tu dieta se ha actualizado con tus nuevas intolerancias y alergias.",
    dashboardTab: "nutrition",
  },
  workout: {
    title: "Actualizando tu rutina",
    stages: ["Revisando tus lesiones...", "Seleccionando ejercicios seguros...", "Adaptando tus sesiones...", "Guardando tu nueva rutina..."],
    success: "Tu rutina se ha actualizado para tener en cuenta tus lesiones y molestias.",
    dashboardTab: "training",
  },
};

export function PlanReviewRunner({ type }: { type: PlanType }) {
  if (type === "workout") return <WorkoutGenerationRunner initial={false} review />;
  return <NutritionPlanReviewRunner />;
}

function NutritionPlanReviewRunner() {
  const [stageIndex, setStageIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasStarted = useRef(false);
  const copy = content.nutrition;

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;

    const regenerate = async () => {
      try {
        const response = await fetch("/api/plans/nutrition/regenerate", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        if (!response.ok) {
          const data: unknown = await response.json();
          const message = data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "No hemos podido actualizar tu plan. Inténtalo de nuevo.";
          setError(message);
          return;
        }
        window.setTimeout(() => {
          setStageIndex(copy.stages.length - 1);
          setCompleted(true);
        }, 500);
      } catch (caught) {
        console.error("Unable to update nutrition plan", caught);
        setError("No hemos podido actualizar tu plan. Inténtalo de nuevo.");
      }
    };
    void regenerate();
  }, [copy.stages.length]);

  useEffect(() => {
    if (completed || error) return;
    const timer = window.setInterval(() => setStageIndex((current) => Math.min(current + 1, copy.stages.length - 1)), 750);
    return () => window.clearInterval(timer);
  }, [completed, error, copy.stages.length]);

  return <PlanPreparationLayout
    state={error ? "error" : completed ? "ready" : "loading"}
    title={error ? "No se ha actualizado el plan" : completed ? "Plan actualizado." : copy.title}
    description={error ?? (completed ? copy.success : copy.stages[stageIndex])}
  >
    {error && <div className="mt-6"><NavigationLink href="/dashboard" kind="dashboard" className={preparationSecondary}>Volver al panel</NavigationLink></div>}
    {completed && <div className="mt-6"><NavigationLink href={`/dashboard?tab=${copy.dashboardTab}`} kind="dashboard" className={preparationSecondary}>Ver mi plan</NavigationLink></div>}
  </PlanPreparationLayout>;
}