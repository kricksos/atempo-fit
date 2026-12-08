import { notFound } from "next/navigation";

import { QuestionnairePreview } from "./preview";

export default function QuestionnairePreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <QuestionnairePreview />;
}
