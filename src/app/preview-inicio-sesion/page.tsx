import { notFound } from "next/navigation";

import { SignInPreview } from "./preview";

export default function SignInPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <SignInPreview />;
}
