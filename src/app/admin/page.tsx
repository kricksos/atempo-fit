import { ShieldCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";

import { AdminWorkspace } from "@/components/admin-workspace";
import { NavigationLink } from "@/components/navigation-control";
import { buildAdminAnalytics } from "@/features/admin/analytics";
import { buildAdminOverview } from "@/features/admin/overview";
import { normalizeSubscriptionPlan, normalizeSubscriptionStatus } from "@/features/subscription/plans";
import { isAdminUser } from "@/lib/admin-access";
import { loadAdminPages, loadAdminUsers } from "@/lib/admin-data-server";
import { dashboardUsageEnabled, webSessionUsageEnabled } from "@/lib/dashboard-usage-server";
import { adminAccountControlsEnabled, isAccountManagementAllowed } from "@/lib/admin-account-controls";
import { premiumGiftsEnabled } from "@/lib/premium-gifts-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function formatDate(value: string | null | undefined) { return value ? new Date(value).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "Sin acceso"; }
function formatRelativeDate(value: string | null | undefined, now: number) { if (!value) return "Sin actividad"; const days = Math.floor((now - new Date(value).getTime()) / 86400000); if (days <= 0) return "Hoy"; if (days === 1) return "Ayer"; if (days < 7) return `Hace ${days} días`; return formatDate(value); }
function reportTime() { return Date.now(); }

export default async function AdminPage() {
  const authClient = await createClient();
  const { data: auth } = await authClient.auth.getUser();
  if (!auth.user) redirect("/login");
  if (!isAdminUser(auth.user)) redirect("/dashboard");
  const db = createAdminClient();
  const now = reportTime();
  const lastWeek = new Date(now - 7 * 86400000).toISOString();
  const lastMonth = new Date(now - 30 * 86400000).toISOString();
  const lastTwoMonths = new Date(now - 60 * 86400000).toISOString();
  const currentTime = new Date(now).toISOString();
  const [users, profiles, workoutPlans, nutritionPlans, weekSessions, monthSessions, analyticsEvents, analyticsConsents] = await Promise.all([
    loadAdminUsers(db),
    loadAdminPages((from, to) => db.from("profiles").select("user_id, name, primary_goal, diet_preference, target_weight_kg, subscription_plan, subscription_status, subscription_started_at, subscription_renews_at, subscription_auto_renew", { count: "exact" }).order("user_id").range(from, to)),
    loadAdminPages((from, to) => db.from("workout_plans").select("id, user_id", { count: "exact" }).eq("active", true).order("user_id").order("id").range(from, to)),
    loadAdminPages((from, to) => db.from("nutrition_plans").select("id, user_id", { count: "exact" }).eq("active", true).order("user_id").order("id").range(from, to)),
    db.from("workout_sessions").select("id", { count: "exact", head: true }).eq("completed", true).gte("completed_at", lastWeek).lte("completed_at", currentTime),
    db.from("workout_sessions").select("id", { count: "exact", head: true }).eq("completed", true).gte("completed_at", lastMonth).lte("completed_at", currentTime),
    loadAdminPages((from, to) => db.from("analytics_events").select("event_name, user_id, created_at, metadata", { count: "exact" }).gte("created_at", lastTwoMonths).lte("created_at", currentTime).order("created_at").order("id").range(from, to)),
    loadAdminPages((from, to) => db.from("user_consents").select("user_id, accepted", { count: "exact" }).eq("consent_type", "analytics").lte("accepted_at", currentTime).order("accepted_at", { ascending: false }).order("id", { ascending: false }).range(from, to)),
  ]);
  if (weekSessions.error) throw weekSessions.error;
  if (monthSessions.error) throw monthSessions.error;
  if (weekSessions.count === null || monthSessions.count === null) throw new Error("No se pudieron contar los entrenamientos completados.");
  const giftsEnabled = premiumGiftsEnabled();
  const giftResult = giftsEnabled
    ? await db.from("premium_gifts").select("id, user_id, status, starts_at, ends_at, months").in("status", ["preparing", "active"])
    : { data: [], error: null };
  if (giftResult.error) throw giftResult.error;
  const giftByUserId = new Map((giftResult.data ?? []).map((gift) => [gift.user_id, gift]));
  const profileByUserId = new Map(profiles.map((profile) => [profile.user_id, profile]));
  const workoutUserIds = new Set(workoutPlans.map((plan) => plan.user_id));
  const nutritionUserIds = new Set(nutritionPlans.map((plan) => plan.user_id));
  const overview = buildAdminOverview(users, profiles, workoutUserIds, nutritionUserIds, { 7: weekSessions.count, 30: monthSessions.count }, now);
  const workspaceUsers = users.map((user) => {
    const profile = profileByUserId.get(user.id);
    return {
      id: user.id,
      email: user.email,
      blocked: Boolean(user.banned_until && Date.parse(user.banned_until) > now),
      protectedAccount: isAdminUser(user),
      accountControlsAllowed: isAccountManagementAllowed(user.id),
      name: profile?.name || "Sin perfil",
      goal: profile?.primary_goal || "Pendiente",
      diet: profile?.diet_preference || "No indicada",
      targetWeight: profile?.target_weight_kg ?? null,
      plan: normalizeSubscriptionPlan(profile?.subscription_plan),
      status: normalizeSubscriptionStatus(profile?.subscription_status),
      startedAt: profile?.subscription_started_at ?? null,
      renewsAt: profile?.subscription_renews_at ?? null,
      autoRenew: profile?.subscription_auto_renew ?? false,
      gift: giftByUserId.get(user.id) ?? null,
      complete: workoutUserIds.has(user.id) && nutritionUserIds.has(user.id),
      createdAt: formatDate(user.created_at),
      lastAccess: formatRelativeDate(user.last_sign_in_at, now),
    };
  });
  const analytics = buildAdminAnalytics(analyticsEvents, analyticsConsents, now, dashboardUsageEnabled(), webSessionUsageEnabled());

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7"><div className="mx-auto max-w-6xl"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce7e6] pb-5"><div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Administración</span></span></div><div className="flex flex-wrap items-center gap-3"><NavigationLink href="/dashboard" kind="dashboard">Volver al dashboard</NavigationLink><span className="inline-flex items-center gap-2 rounded-full border border-[#dce8e7] bg-white px-3 py-2 text-xs font-semibold text-[#526e75]"><ShieldCheck size={15} aria-hidden="true" /> Modo administrador</span></div></header><section className="relative mt-6 overflow-hidden rounded-[1.75rem] bg-[#173b44] p-6 text-white sm:p-8"><div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 size-72 rounded-full border border-white/10 shadow-[0_0_0_3rem_rgba(255,255,255,0.025),0_0_0_6rem_rgba(255,255,255,0.02)]" /><div className="relative"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#a6eee0]">Tu espacio de gestión</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.05em] sm:text-4xl">Centro de control.</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#d0e3e1]">Una vista clara para revisar la actividad, los usuarios y sus planes.</p></div></section><AdminWorkspace overview={overview} users={workspaceUsers} analytics={analytics} giftsEnabled={giftsEnabled} accountControlsEnabled={adminAccountControlsEnabled()} /></div></main>;
}
