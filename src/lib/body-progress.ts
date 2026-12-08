import type { ProgressMeasurementSummary } from "@/components/progress-checkin-form";

export type BodyMeasurement = ProgressMeasurementSummary & { id: string };
export type BodyPeriod = "4semanas" | "mes" | "ano" | "todo";

export function measurementsInPeriod(entries: BodyMeasurement[], period: BodyPeriod, asOf: string, year: string, month: string) {
  const end = asOf.slice(0, 10);
  const startDate = new Date(`${end}T00:00:00Z`);
  startDate.setUTCDate(startDate.getUTCDate() - 27);
  const start = startDate.toISOString().slice(0, 10);
  return entries.filter((entry) => {
    const date = entry.measuredAt.slice(0, 10);
    if (period === "4semanas") return date >= start && date <= end;
    if (period === "mes") return date.startsWith(`${year}-${month}-`);
    if (period === "ano") return date.startsWith(`${year}-`);
    return true;
  }).sort((a, b) => a.measuredAt.localeCompare(b.measuredAt) || a.id.localeCompare(b.id));
}
