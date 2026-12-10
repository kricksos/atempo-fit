import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { DashboardNotice, dashboardNoticeActionClassName } from "@/components/dashboard-notice";
import { foodRestrictionLabelsFromRestrictions, foodRestrictionsFromLabels, sameFoodRestrictions } from "@/lib/food-restrictions";

type NutritionRestrictionNoticeProps = {
  restrictions: unknown;
  hasActivePlan: boolean;
  planSnapshot: unknown;
  reviewNeeded: boolean;
};

export function NutritionRestrictionNotice({ restrictions, hasActivePlan, planSnapshot, reviewNeeded }: NutritionRestrictionNoticeProps) {
  if (!Array.isArray(restrictions) || restrictions.length === 0) return null;

  const labels = foodRestrictionLabelsFromRestrictions(restrictions).filter((label) => label !== "Ninguna");
  const knownRestrictions = foodRestrictionsFromLabels(labels);
  const unidentified = restrictions.some((restriction) => typeof restriction !== "string" || !knownRestrictions.includes(restriction));
  const displayedLabels = [...labels, ...(unidentified ? ["Otra restricción sin identificar"] : [])];
  const snapshotRestrictions = planSnapshot && typeof planSnapshot === "object" && "food_restrictions" in planSnapshot
    ? planSnapshot.food_restrictions
    : undefined;
  const sameRestrictions = !unidentified && sameFoodRestrictions(snapshotRestrictions, restrictions);
  const needsReview = hasActivePlan && (reviewNeeded || !sameRestrictions);
  const message = needsReview
    ? "Tu dieta podría no reflejar estas restricciones. Revísala y comprueba alimentos, ingredientes, etiquetas y posible contaminación cruzada."
    : "Comprueba alimentos, ingredientes, etiquetas y posible contaminación cruzada.";

  return <DashboardNotice
    label="Alergias o intolerancias registradas"
    title={`Alergias o intolerancias: ${displayedLabels.join(" · ")}`}
    message={`${message} Ante dudas, consulta a un profesional sanitario.`}
    action={needsReview ? <Link href="/checkin?mode=nutrition" className={dashboardNoticeActionClassName}>Revisar mi dieta <ArrowRight size={14} aria-hidden="true" /></Link> : undefined}
  />;
}
