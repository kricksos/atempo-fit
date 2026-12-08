import { mondayKey } from "@/features/gamification/activity";

export type AnalysisWeek = { start: string; end: string; sessions: number };

export function completedWeekRanges(asOf: string) {
  const currentMonday = new Date(`${mondayKey(asOf)}T00:00:00Z`);
  return [3, 2, 1].map((weeksAgo) => {
    const start = new Date(currentMonday);
    start.setUTCDate(start.getUTCDate() - weeksAgo * 7);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 7);
    return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
  });
}
