import { notFound } from "next/navigation";

import { AssistantPreview } from "./preview";

export default function AssistantPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AssistantPreview />;
}
