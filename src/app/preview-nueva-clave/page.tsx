import { notFound } from "next/navigation";

import { ResetPasswordPreview } from "./preview";

export default function ResetPasswordPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ResetPasswordPreview />;
}
