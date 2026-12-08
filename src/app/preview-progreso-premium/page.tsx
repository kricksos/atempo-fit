import { notFound } from "next/navigation";

import { ProgressPremiumPreview } from "./preview";

export default async function ProgressPremiumPreviewPage({ searchParams }: { searchParams: Promise<{ apartado?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { apartado } = await searchParams;
  return <ProgressPremiumPreview initialAnalysis={apartado === "analisis"} initialMeasurements={apartado === "medidas"} />;
}
