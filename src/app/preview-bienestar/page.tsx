import { notFound } from "next/navigation";

import { WellnessPreview } from "./preview";

export default function WellnessPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <WellnessPreview />;
}
