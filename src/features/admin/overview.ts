import { hasPaidAccess, normalizeSubscriptionPlan, normalizeSubscriptionStatus } from "@/features/subscription/plans";

type User = { id: string; created_at: string };
type Profile = {
  user_id: string;
  subscription_plan?: string | null;
  subscription_status?: string | null;
  subscription_renews_at?: string | null;
  subscription_auto_renew?: boolean | null;
};

export type AdminOverview = {
  registrations: { 7: number; 30: number };
  sessions: { 7: number; 30: number };
  paidAccess: number;
  bothPlans: number;
  recentUserIds: string[];
};

export function buildAdminOverview(
  users: User[],
  profiles: Profile[],
  workoutUsers: Set<string>,
  nutritionUsers: Set<string>,
  sessions: AdminOverview["sessions"],
  now: number,
): AdminOverview {
  const registeredWithin = (days: number) => users.filter((user) => {
    const time = Date.parse(user.created_at);
    return time >= now - days * 86400000 && time <= now;
  }).length;
  const profilesByUser = new Map(profiles.map((profile) => [profile.user_id, profile]));
  return {
    registrations: { 7: registeredWithin(7), 30: registeredWithin(30) },
    sessions,
    paidAccess: users.filter(({ id }) => {
      const profile = profilesByUser.get(id);
      return profile && hasPaidAccess(
        normalizeSubscriptionPlan(profile.subscription_plan),
        normalizeSubscriptionStatus(profile.subscription_status),
        profile.subscription_renews_at ?? null,
        now,
        profile.subscription_auto_renew ?? undefined,
      );
    }).length,
    bothPlans: users.filter(({ id }) => workoutUsers.has(id) && nutritionUsers.has(id)).length,
    recentUserIds: [...users]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || a.id.localeCompare(b.id))
      .slice(0, 3).map((user) => user.id),
  };
}
