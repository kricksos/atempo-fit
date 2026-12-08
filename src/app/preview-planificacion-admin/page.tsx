import { notFound } from "next/navigation";

import { AdminPlanningPreview } from "./preview";

export default function AdminPlanningPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AdminPlanningPreview />;
}
