import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { DashboardNotice, dashboardNoticeActionClassName } from "@/components/dashboard-notice";
import { adaptationsFromSnapshot } from "@/components/workout-adaptation-notice";
import { injuryLabelsFromRestrictions, restrictionsFromInjuryLabels } from "@/lib/injuries";
import { workoutPlanOrigin } from "@/lib/workout-plan-origin";

type WorkoutInjuryNoticeProps = {
  restrictions: unknown;
  planSource: string | null;
  planSnapshot: Record<string, unknown> | null;
  reviewNeeded: boolean;
};

export function WorkoutInjuryNotice({ restrictions, planSource, planSnapshot, reviewNeeded }: WorkoutInjuryNoticeProps) {
  if (!Array.isArray(restrictions) || restrictions.length === 0) return null;

  const labels = injuryLabelsFromRestrictions(restrictions).filter((label) => label !== "Ninguna");
  const knownRestrictions = restrictionsFromInjuryLabels(labels);
  const unidentified = restrictions.some((restriction) => typeof restriction !== "string" || !knownRestrictions.includes(restriction));
  const displayedLabels = [...labels, ...(unidentified ? ["Otra restricción sin identificar"] : [])];
  const origin = workoutPlanOrigin(planSource, planSnapshot);
  const automatic = origin === "automatic";
  const snapshotRestrictions = planSnapshot?.restrictions;
  const sameRestrictions = !unidentified && Array.isArray(snapshotRestrictions) &&
    snapshotRestrictions.every((restriction) => typeof restriction === "string") &&
    new Set(snapshotRestrictions).size === new Set(restrictions).size &&
    restrictions.every((restriction) => snapshotRestrictions.includes(restriction));
  const needsReview = automatic && (reviewNeeded || !sameRestrictions);
  const adaptations = automatic ? adaptationsFromSnapshot(planSnapshot) : [];
  const missingGroups = adaptations.flatMap((item) => item.kind === "coverage" ? item.missingGroups : []);
  const reviewReasons = [...new Set(adaptations.flatMap((item) => item.kind === "review" ? item.reasons : []))];

  const message = needsReview
    ? "No podemos confirmar que tu rutina automática tenga en cuenta estas zonas."
    : automatic
      ? "Tu rutina automática se generó teniendo en cuenta estas zonas, pero podría no ser adecuada para ti."
      : origin === "manual"
        ? "En esta rutina manual, los ejercicios no se comprueban automáticamente con tus lesiones o molestias. Algunos podrían causar dolor o agravar tus síntomas."
        : planSource
          ? "No podemos confirmar si esta rutina tiene en cuenta tus lesiones o molestias."
          : "Ten en cuenta estas zonas al entrenar.";
  const limitations = automatic
    ? ` Las restricciones pueden limitar los ejercicios disponibles y dejar parte de los músculos o del tiempo sin cubrir.${missingGroups.length ? ` En esta rutina no hay trabajo directo de: ${missingGroups.join(", ")}.` : ""} La carga y la recuperación no se han evaluado individualmente.`
    : "";

  return <DashboardNotice
    label="Lesiones o molestias registradas"
    title={`Lesiones o molestias: ${displayedLabels.join(" · ")}`}
    message={`${message}${limitations} Consulta a un profesional sanitario antes de entrenar y detente ante dolor o síntomas.`}
    action={<>
      {reviewReasons.length > 0 && <details className="ml-12 w-full text-xs leading-5 text-[#735f42] sm:ml-0">
        <summary className="cursor-pointer font-semibold text-[#765016]">Ver detalles de la rutina</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4">{reviewReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
      </details>}
      {needsReview && <Link href="/checkin?mode=workout" className={dashboardNoticeActionClassName}>Revisar mi rutina <ArrowRight size={14} aria-hidden="true" /></Link>}
    </>}
  />;
}
