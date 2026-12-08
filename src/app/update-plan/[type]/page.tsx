import { notFound, redirect } from "next/navigation";

import { PlanReviewRunner } from "@/components/plan-review-runner";
import { getPremiumAccess } from "@/lib/premium-access-server";
import { createClient } from "@/lib/supabase/server";

export default async function UpdatePlanPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (type !== "nutrition" && type !== "workout") notFound();
  if (type === "nutrition") {
    const authClient = await createClient();
    const { data: auth } = await authClient.auth.getUser();
    if (!auth.user) redirect("/login");
    if (!await getPremiumAccess(auth.user.id)) redirect("/dashboard?tab=nutrition");
  }
  return <PlanReviewRunner type={type} />;
}