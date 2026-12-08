import { notFound } from "next/navigation";

import { StatesPreview } from "./preview";

export default function StatesPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <StatesPreview />;
}
