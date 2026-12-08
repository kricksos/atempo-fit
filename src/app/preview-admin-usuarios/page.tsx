import { notFound } from "next/navigation";

import { UsersPreview } from "./preview";

export default function UsersPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <UsersPreview />;
}
