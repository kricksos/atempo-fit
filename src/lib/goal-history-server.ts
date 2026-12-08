import type { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

export type GoalHistoryEntry = Database["public"]["Tables"]["profile_goal_history"]["Row"];
export type GoalHistory = { available: true; entries: GoalHistoryEntry[] } | { available: false };

export async function loadGoalHistory(db: ReturnType<typeof createAdminClient>, userId: string): Promise<GoalHistory> {
  const entries: GoalHistoryEntry[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from("profile_goal_history")
      .select("*")
      .eq("user_id", userId)
      .order("sequence", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) {
      if (error.code === "PGRST205" || error.code === "42P01") {
        console.error("Goal history is unavailable: the database migration has not been applied.");
        return { available: false };
      }
      throw error;
    }
    entries.push(...data);
    if (data.length < pageSize) return { available: true, entries };
  }
}
