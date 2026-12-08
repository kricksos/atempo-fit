import { notFound } from "next/navigation";

import { AchievementsPreview } from "./preview";

export default function AchievementsPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AchievementsPreview />;
}
