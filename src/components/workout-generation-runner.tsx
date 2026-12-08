"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { NavigationLink } from "@/components/navigation-control";
import { PlanPreparationLayout, preparationPrimary, preparationSecondary } from "@/components/plan-preparation-layout";
import { adaptationProposalFromResponse, WorkoutAdaptationNotice, type AdaptationProposal } from "@/components/workout-adaptation-notice";
import type { WorkoutAdaptation } from "@/features/planning/engine";

export function WorkoutGenerationRunner({ initial, review = false, returnToPreview = false }: { initial: boolean; review?: boolean; returnToPreview?: boolean }) {
  const [busy, setBusy] = useState(true);
  const [stageIndex, setStageIndex] = useState(0);
  const [proposal, setProposal] = useState<AdaptationProposal | null>(null);
  const [adaptations, setAdaptations] = useState<WorkoutAdaptation[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const endpoint = initial ? "/api/plans/generate" : review ? "/api/plans/workout/regenerate" : "/api/workouts/automatic";
  const stages = initial
    ? ["Revisando tu perfil y disponibilidad...", "Seleccionando ejercicios compatibles...", "Calculando tu orientación nutricional...", "Preparando tu propuesta..."]
    : ["Revisando tu perfil y disponibilidad...", "Seleccionando ejercicios compatibles...", "Ajustando tus sesiones...", "Preparando tu propuesta..."];

  const generate = useCallback(async (adaptationToken?: string) => {
    setBusy(true);
    setStageIndex(0);
    setProposal(null);
    setError(null);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adaptationToken }) });
      const data: { error?: string; generated?: boolean; reason?: string; adaptations?: WorkoutAdaptation[] } = await response.json();
      const pending = adaptationProposalFromResponse(data);
      if (pending) {
        setProposal(pending);
      } else {
        if (!response.ok) throw new Error(data.error ?? "No hemos podido preparar tu plan.");
        setAdaptations(data.adaptations ?? []);
        setMessage(data.generated === false && data.reason === "active_plan_exists" ? "Tu plan activo ya está disponible; no hemos creado otro." : initial ? "Tu rutina y tu dieta están listas." : "Tu rutina automática ya está activa.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No hemos podido conectar. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }, [endpoint, initial]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void generate();
  }, [generate]);

  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => setStageIndex((current) => Math.min(current + 1, stages.length - 1)), 750);
    return () => window.clearInterval(timer);
  }, [busy, stages.length]);

  return <PlanPreparationLayout
    state={busy ? "loading" : proposal ? "review" : message ? "ready" : "error"}
    title={busy ? "Preparando tu plan" : proposal ? "Revisa tu rutina adaptada" : message ? "Plan preparado." : "No se ha generado el plan"}
    description={busy ? stages[stageIndex] : proposal ? "Todavía no se ha activado la nueva rutina. Revisa los ejercicios y avisos antes de continuar." : message ?? "Puedes revisar tus datos antes de intentarlo de nuevo."}
    details={proposal ? <WorkoutAdaptationNotice adaptations={proposal.adaptations} proposal={proposal} /> : message && adaptations.length ? <WorkoutAdaptationNotice adaptations={adaptations} /> : undefined}
  >
    {proposal ? <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={() => void generate(proposal.adaptationToken)} className={preparationPrimary}>Activar rutina adaptada</button><NavigationLink href={!initial && !review ? "/workout/builder?setup=chooser" : "/dashboard?tab=training"} kind="back" className={preparationSecondary}>Cancelar</NavigationLink></div> : null}
    {error ? <><p className="mt-5 text-sm font-semibold text-[#a64e3c]" role="alert">{error}</p><div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => void generate()} className={preparationPrimary}>Volver a intentarlo</button>{!initial && !review ? <NavigationLink href="/workout/builder?setup=chooser" kind="back" className={preparationSecondary}>Volver al configurador</NavigationLink> : <NavigationLink href="/dashboard" kind="dashboard" className={preparationSecondary}>Volver al panel</NavigationLink>}</div><Link href="/checkin?mode=workout" className="mt-4 inline-block text-sm font-semibold text-[#08786f] underline">Revisar tiempo, material y restricciones</Link></> : null}
    {message ? <div className="mt-6"><NavigationLink href={returnToPreview ? "/preview" : "/dashboard?tab=training"} kind="dashboard" className={preparationSecondary}>{returnToPreview ? "Continuar" : "Ver mi plan"}</NavigationLink></div> : null}
  </PlanPreparationLayout>;
}
