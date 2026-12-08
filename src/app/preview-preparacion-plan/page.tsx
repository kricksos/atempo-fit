import { notFound } from "next/navigation";

import { PlanPreparationPreview } from "./preview";

export default function PlanPreparationPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <PlanPreparationPreview />;
}
