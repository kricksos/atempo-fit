"use client";

import { useState } from "react";
import { NextStepPanel } from "@/components/next-step-panel";
import { WorkoutPlayerRebuilt, type WorkoutExercise, type WorkoutSessionRequest } from "@/components/workout-player-rebuilt";

async function simulateSession(request: WorkoutSessionRequest): Promise<Response> {
  if (request.action === "start") return Response.json({ sessionId: "sesion-ejemplo" });
  if (request.action === "save") return Response.json({ saved: true });
  return Response.json({ completed: true, recordExerciseIds: [], streak: 0 });
}

export function WorkoutDemo({ exercises }: { exercises: WorkoutExercise[] }) {
  const [started, setStarted] = useState(false);
  return <>
    <div role="note" className="border-b border-[#d6e5e2] bg-[#edf7f4] px-5 py-3 text-center text-sm text-[#315d59]"><strong>Entrenamiento de ejemplo.</strong> Puedes probar todo el recorrido; no se inicia ni se guarda ninguna sesión real.</div>
    {started ? <WorkoutPlayerRebuilt mode="preview" requestSession={simulateSession} workoutDayId="dia-ejemplo" workoutName="Fuerza · cuerpo completo (ejemplo)" exercises={exercises} lastPerformance={[
      { exerciseId: "sentadilla-ejemplo", setNumber: 1, weightKg: 20, repetitions: 10, durationSeconds: null },
      { exerciseId: "sentadilla-ejemplo", setNumber: 2, weightKg: 20, repetitions: 10, durationSeconds: null },
      { exerciseId: "plancha-ejemplo", setNumber: 1, weightKg: 0, repetitions: 0, durationSeconds: 24 },
      { exerciseId: "plancha-ejemplo", setNumber: 2, weightKg: 0, repetitions: 0, durationSeconds: 22 },
      { exerciseId: "plancha-ejemplo", setNumber: 3, weightKg: 0, repetitions: 0, durationSeconds: 18 },
    ]} personalBestTimes={{ "plancha-ejemplo": 28 }} /> : <main className="mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-12">
      <p className="mb-4 text-sm text-[#526e69]">Inicio del entrenamiento · vista de ejemplo</p>
      <NextStepPanel
        completedToday={false}
        workoutLabel="Fuerza · cuerpo completo"
        workoutHref={null}
        workoutDetails={{ day: 1, days: 3, muscles: "Piernas · pecho · espalda · hombros", exerciseCount: exercises.length, estimatedMinutes: 45, variant: "Cuerpo completo" }}
        hasProfile
        onPreviewAction={() => setStarted(true)}
      />
    </main>}
  </>;
}
