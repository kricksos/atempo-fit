"use client";

import { useState } from "react";

import { AchievementsWorkspace } from "@/components/achievements-workspace";
import { computeGamification } from "@/features/gamification/xp";

const samples = {
  activity: { workoutSessionsCount: 12, measurementsCount: 6, bodyMeasurementsCount: 2, nutritionDaysCount: 4, bestStreak: 4, weightDeltaKg: 1.2, targetSet: true, targetReached: false, weeklyActiveDays: 2, completedWeeklyGoals: 2 },
  start: { workoutSessionsCount: 0, measurementsCount: 0, bodyMeasurementsCount: 0, nutritionDaysCount: 0, bestStreak: 0, weightDeltaKg: null, targetSet: false, targetReached: false, weeklyActiveDays: 0, completedWeeklyGoals: 0 },
} as const;
type Sample = keyof typeof samples;
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

export function AchievementsPreview() {
  const [sample, setSample] = useState<Sample>("activity");
  const summary = { ...computeGamification(samples[sample]), currentStreak: sample === "activity" ? 2 : 0, bestStreak: samples[sample].bestStreak };

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-5 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-xs leading-5 text-[#526e75]">
        <p><strong className="text-[#173b44]">Muestra de logros.</strong> Datos ficticios: no se consulta ni modifica tu cuenta.</p>
        <div role="group" aria-label="Datos de ejemplo" className="flex gap-2">
          {([{ value: "activity", label: "Con actividad" }, { value: "start", label: "Empezando" }] as const).map((option) => <button key={option.value} type="button" aria-pressed={sample === option.value} onClick={() => setSample(option.value)} className={`min-h-10 rounded-full border px-3 font-semibold ${sample === option.value ? "border-[#375dac] bg-[#edf2ff] text-[#375dac]" : "border-[#dfe5ec] text-[#526e75]"} ${focus}`}>{option.label}</button>)}
        </div>
      </div>
      <AchievementsWorkspace summary={summary} />
    </div>
  </main>;
}
