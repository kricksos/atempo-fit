import { NavigationLink } from "@/components/navigation-control";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { isAdminUser } from "@/lib/admin-access";
import { loadAdminPages, loadAdminUsers } from "@/lib/admin-data-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { AdminPlanning } from "@/components/admin-planning";

export default async function AdminPlansPage() {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) redirect("/login");
  if (!isAdminUser(auth.user)) redirect("/dashboard");

  const db = createAdminClient();
  const [users, profiles, workouts, nutrition] = await Promise.all([
    loadAdminUsers(db),
    loadAdminPages((from, to) => db.from("profiles").select("user_id, name, primary_goal", { count: "exact" }).order("user_id").range(from, to)),
    loadAdminPages((from, to) => db.from("workout_plans").select("id, user_id", { count: "exact" }).eq("active", true).order("user_id").order("id").range(from, to)),
    loadAdminPages((from, to) => db.from("nutrition_plans").select("id, user_id", { count: "exact" }).eq("active", true).order("user_id").order("id").range(from, to)),
  ]);
  const profileByUserId = new Map(profiles.map((profile) => [profile.user_id, profile]));
  const workoutIds = new Set(workouts.map((plan) => plan.user_id));
  const nutritionIds = new Set(nutrition.map((plan) => plan.user_id));
  const planningUsers = users.map((user) => {
    const profile = profileByUserId.get(user.id);
    return { id: user.id, name: profile?.name || "Sin perfil", email: user.email ?? "", goal: profile?.primary_goal || "Pendiente", workout: workoutIds.has(user.id), nutrition: nutritionIds.has(user.id) };
  });

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7"><div className="mx-auto max-w-6xl"><header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dce7e6] pb-5"><Link href="/admin" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><ShieldCheck size={18} aria-hidden="true" /></span><span className="font-semibold">Atempo Fit Admin</span></Link><NavigationLink href="/admin" kind="back">Vista general</NavigationLink></header><AdminPlanning users={planningUsers} /></div></main>;
}
