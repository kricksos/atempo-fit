import { notFound } from "next/navigation";

import { UsagePreview } from "./preview";

export default function UsagePreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <UsagePreview />;
}
