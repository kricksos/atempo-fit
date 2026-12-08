import { notFound } from "next/navigation";

import { RoutineLibraryPreview } from "./preview";

export default function RoutineLibraryPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <RoutineLibraryPreview />;
}
