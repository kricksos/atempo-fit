import assert from "node:assert/strict";

import { measurementsInPeriod, type BodyMeasurement } from "../src/lib/body-progress";

const entry = (id: string, measuredAt: string): BodyMeasurement => ({
  id, measuredAt, weightKg: 70, waistCm: null, chestCm: null, armCm: null, thighCm: null,
});
const entries = [
  entry("future", "2026-03-02"), entry("last", "2026-03-01"), entry("first-b", "2026-02-02"),
  entry("first-a", "2026-02-02"), entry("old", "2026-02-01"), entry("year", "2025-12-31"),
];

assert.deepEqual(measurementsInPeriod(entries, "4semanas", "2026-03-01", "2026", "03").map((item) => item.id), ["first-a", "first-b", "last"]);
assert.deepEqual(measurementsInPeriod(entries, "mes", "2026-03-01", "2026", "02").map((item) => item.id), ["old", "first-a", "first-b"]);
assert.deepEqual(measurementsInPeriod(entries, "ano", "2026-03-01", "2025", "03").map((item) => item.id), ["year"]);
assert.deepEqual(measurementsInPeriod(entries, "todo", "2026-03-01", "2026", "03").map((item) => item.id), ["year", "old", "first-a", "first-b", "last", "future"]);
assert.deepEqual(measurementsInPeriod(entries, "mes", "2026-03-01", "2025", "01"), []);
assert.deepEqual(measurementsInPeriod([entry("leap", "2024-02-29")], "4semanas", "2024-03-27", "2024", "03").map((item) => item.id), ["leap"]);
console.log("Medidas: límites de cuatro semanas, mes, año, fechas repetidas y periodos vacíos.");
