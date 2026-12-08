import { notFound } from "next/navigation";

import { SubscriptionsPreview } from "./preview";

export default function SubscriptionsPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <SubscriptionsPreview />;
}
