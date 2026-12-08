import { notFound } from "next/navigation";

import { AnalyticsPreview } from "./preview";

export default function AnalyticsPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AnalyticsPreview />;
}
