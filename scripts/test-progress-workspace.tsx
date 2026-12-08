import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { ProgressCheckinForm } from "../src/components/progress-checkin-form";
import { ProgressWorkspace } from "../src/components/progress-workspace";

const router = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {}, bfcacheId: "test" };
const props = {
  latestCheckin: null, initialTargetWeightKg: null, latestMeasurement: null, previousMeasurement: null,
  primaryGoal: "", activeInjuries: [], activeFoodRestrictions: [],
};
const renderForm = (mode: "measurements" | "wellness" | "combined") => renderToStaticMarkup(<AppRouterContext.Provider value={router}><ProgressCheckinForm {...props} mode={mode} /></AppRouterContext.Provider>);
const measures = renderForm("measurements");
assert.match(measures, /Guardar medidas/);
assert.match(measures, /Peso \(kg\)/);
assert.doesNotMatch(measures, /¿Hay algo más que debamos saber/);
const wellness = renderForm("wellness");
assert.match(wellness, /Guardar revisión/);
assert.match(wellness, /¿Hay algo más que quieras contar/);
assert.doesNotMatch(wellness, /Peso \(kg\)/);
const previous = {
  checked_in_at: "2026-01-01", energy_score: 4, sleep_score: 2, stress_score: 3, soreness_score: 1,
  training_adherence: "high" as const, nutrition_adherence: "low" as const,
  pain_present: false, pain_area: null, pain_severity: null, notes: "Nota anterior",
};
const populated = renderToStaticMarkup(<AppRouterContext.Provider value={router}><ProgressCheckinForm {...props} latestCheckin={previous} activeInjuries={["Hombro"]} activeFoodRestrictions={["Gluten"]} mode="wellness" /></AppRouterContext.Provider>);
assert.match(populated, /name="wellness-energy" checked="" value="4"/);
assert.match(populated, /name="wellness-nutrition" checked="" value="low"/);
assert.match(populated, /Nada o muy poco/);
assert.equal((populated.match(/1 = nada o muy poco · 5 = mucho/g) ?? []).length, 2);
assert.match(populated, /aria-pressed="true"[^>]*>Hombro/);
assert.match(populated, /aria-pressed="true"[^>]*>Gluten/);
assert.match(populated, /Nota anterior/);
assert.match(populated, /el plan no se adapta automáticamente/);
const combined = renderForm("combined");
assert.match(combined, /Peso \(kg\)/);
assert.match(combined, /¿Hay algo más que debamos saber/);
const workspace = renderToStaticMarkup(<ProgressWorkspace entries={[]} checkins={[]} measurementForm={<p>Formulario de medidas</p>} wellnessForm={<p>Formulario de bienestar</p>} analysis={<p>Análisis real</p>} asOf="2026-11-23" primaryGoal="" targetWeightKg={null} goalHistory={{ available: true, entries: [] }} analysisWeeks={[]} plannedDays={null} />);
for (const label of ["Cada paso cuenta", "Mis medidas", "Mi bienestar", "Evolución de entrenamiento", "Análisis y ajustes"]) assert.ok(workspace.includes(label));
assert.doesNotMatch(workspace, /Función Premium/);
console.log("Progreso: apartados y formularios de medidas y bienestar separados.");
