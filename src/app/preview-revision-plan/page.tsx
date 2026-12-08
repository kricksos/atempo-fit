import { notFound } from "next/navigation";

import { PlanReviewPreview } from "./preview";

export default function PlanReviewPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <PlanReviewPreview />;
}
