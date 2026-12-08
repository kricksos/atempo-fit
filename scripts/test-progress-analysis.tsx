import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ProgressAnalysis } from "../src/components/progress-analysis";
import { ProgressPanel } from "../src/components/progress-panel";
import { completedWeekRanges } from "../src/lib/progress-analysis";
import type { ProgressCheckinSummary } from "../src/components/progress-checkin-form";

const ranges = completedWeekRanges("2026-01-05");
assert.deepEqual(ranges, [
  { start: "2025-12-15", end: "2025-12-22" },
  { start: "2025-12-22", end: "2025-12-29" },
  { start: "2025-12-29", end: "2026-01-05" },
]);
assert.deepEqual(completedWeekRanges("2026-01-11"), ranges);

const review = (checked_in_at: string, sleep_score: number): ProgressCheckinSummary => ({
  checked_in_at, sleep_score, energy_score: 3, stress_score: 3, soreness_score: 3,
  training_adherence: "medium", nutrition_adherence: "medium", pain_present: false,
  pain_area: null, pain_severity: null, notes: null,
});
const measurement = (id: string, measuredAt: string, weightKg: number) => ({
  id, measuredAt, weightKg, waistCm: null, chestCm: null, armCm: null, thighCm: null,
});
const render = (props: Partial<React.ComponentProps<typeof ProgressAnalysis>>) => renderToStaticMarkup(
  <ProgressAnalysis weeks={ranges.map((range, index) => ({ ...range, sessions: index }))} plannedDays={3}
    checkins={[]} entries={[]} primaryGoal="" onNavigate={() => {}} {...props} />,
);
const empty = render({ entries: [measurement("onboarding", "2020-01-01", 100)] });
assert.match(empty, /3 sesiones completadas/);
assert.match(empty, /3 días de entrenamiento/);
assert.match(empty, /no hay revisiones de bienestar/i);
assert.match(empty, /no hay medidas registradas/i);
assert.doesNotMatch(empty, /100 kg/);
assert.match(empty, /disponibilidad mostrada es la actual/);
assert.match(empty, /En 2 de esas semanas registraste menos sesiones/);
assert.doesNotMatch(render({ weeks: ranges.map((range) => ({ ...range, sessions: 0 })) }), /En 2 de esas semanas/);
assert.doesNotMatch(render({ plannedDays: null }), /registraste menos sesiones que los días configurados/);
const one = render({ checkins: [review("2026-01-03T12:00:00Z", 4)], entries: [measurement("a", "2026-01-02", 80)] });
assert.match(one, /Solo hay una revisión/);
assert.match(one, /Solo hay un registro/);
const complete = render({
  checkins: [review("2026-01-01T12:00:00Z", 2), review("2026-01-03T12:00:00Z", 4), review("2025-12-01T12:00:00Z", 1)],
  entries: [measurement("a", "2026-01-01", 80), measurement("b", "2026-01-03", 79), measurement("c", "2025-12-01", 85)],
  primaryGoal: "Mantener peso",
});
assert.ok(complete.indexOf("Sueño 4") < complete.indexOf("Sueño 2"));
assert.match(complete, /valoraste tu sueño con 4\/5/);
assert.doesNotMatch(complete, /Sueño 1/);
assert.ok(complete.indexOf("79 kg") < complete.indexOf("80 kg"));
assert.doesNotMatch(complete, /85 kg/);
assert.match(complete, /Objetivo actual: Mantener peso/);
const error = render({ weeks: null });
assert.match(error, /No hemos podido cargar las sesiones/);
assert.doesNotMatch(error, /No hay sesiones completadas registradas/);
const dayAgo = (days: number) => {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
};
const renderAdjustment = (entries: ReturnType<typeof measurement>[], daysSinceLastMeasurement: number) => renderToStaticMarkup(
  <ProgressPanel entries={entries} primaryGoal="Ganar masa muscular" targetWeightKg={null} daysSinceLastMeasurement={daysSinceLastMeasurement} />,
);
assert.doesNotMatch(renderAdjustment([measurement("old", dayAgo(21), 80)], 21), /Reajustar plan/);
assert.doesNotMatch(renderAdjustment([measurement("old", dayAgo(21), 80), measurement("recent", dayAgo(18), 80)], 18), /Reajustar plan/);
assert.doesNotMatch(renderAdjustment([measurement("old", dayAgo(15), 80), measurement("recent", dayAgo(7), 80)], 7), /Reajustar plan/);
const adjustment = renderAdjustment([measurement("old", dayAgo(21), 80), measurement("recent", dayAgo(1), 80)], 1);
assert.match(adjustment, /Reajustar plan/);
assert.match(adjustment, /cambios automáticamente a la dieta y la rutina/);
console.log("Análisis: semanas completas, registros reales, datos insuficientes y errores comprobados.");
