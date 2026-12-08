import { notFound } from "next/navigation";

import { SubscriptionPreview } from "./preview";

export default function SubscriptionPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <SubscriptionPreview />;
}
