import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OrbitCompletion, OrbitSession } from "../src/components/workout-orbit-session";
import type { WorkoutExercise } from "../src/components/workout-player-rebuilt";

const exercise: WorkoutExercise = { id: "squat", name: "Sentadilla", sets: 1, repetitions: "8-12", restSeconds: 90, media: null, illustration: false, description: "Sujeta el recipiente con firmeza." };
const common = {
  workoutName: "Ejemplo",
  exercise,
  activeIndex: 0,
  exerciseCount: 2,
  progress: 50,
  prescription: "8-12",
  timed: false,
  previousLogs: [{ exerciseId: "squat", setNumber: 1, weightKg: 20, repetitions: 10, durationSeconds: null }],
  personalBestSeconds: null,
  sets: [{ weightKg: 25, repetitions: 8, durationSeconds: null }],
  media: null,
  onUpdateSet: () => {},
  onRecordTimedSet: () => {},
  onPrevious: () => {},
  onNext: () => {},
  onComplete: () => {},
  isBusy: false,
  savedMessage: null,
  error: null,
};

const strength = renderToStaticMarkup(<OrbitSession {...common} />);
assert.match(strength, /Peso en kg, serie 1/);
assert.match(strength, /Repeticiones, serie 1/);
assert.match(strength, /20 kg × 10/);
assert.match(strength, /Descanso tras la serie: 90 s/);
assert.match(strength, /Sujeta el recipiente con firmeza/);
assert.match(strength, /Iniciar descanso/);
assert.match(strength, /Siguiente ejercicio/);

const timed = renderToStaticMarkup(<OrbitSession {...common} exercise={{ ...exercise, name: "Plancha", repetitions: "30 segundos" }} activeIndex={1} timed previousLogs={[]} prescription="30 segundos" error="Revisa los segundos." />);
assert.match(timed, /Iniciar serie/);
assert.match(timed, /Cronómetro de la serie/);
assert.match(timed, /Mejor marca personal/);
assert.doesNotMatch(timed, /Tiempo objetivo: 30 s/);
assert.doesNotMatch(timed, /Segundos realizados, serie 1/);
assert.match(timed, /aria-label="Cronómetro, serie 1"/);
assert.doesNotMatch(timed, /Temporizador de descanso/);
assert.doesNotMatch(timed, /Peso en kg, serie 1/);
assert.match(timed, /role="alert"[^>]*>Revisa los segundos\./);
assert.match(timed, /Finalizar entrenamiento/);

const threeTimedSets = [1, 2, 3].map(() => ({ weightKg: 0, repetitions: 0, durationSeconds: null }));
const timedThree = renderToStaticMarkup(<OrbitSession {...common} exercise={{ ...exercise, name: "Plancha", sets: 3, repetitions: "30 segundos" }} timed previousLogs={[]} sets={threeTimedSets} />);
assert.equal((timedThree.match(/Cronómetro de la serie/g) ?? []).length, 1);
assert.match(timedThree, /Serie 1 de 3/);
assert.match(timedThree, /Serie 2/);
assert.match(timedThree, /Serie 3/);
assert.match(timedThree, /Pendiente/);
const timedComplete = renderToStaticMarkup(<OrbitSession {...common} exercise={{ ...exercise, name: "Plancha", sets: 3, repetitions: "30 segundos" }} timed previousLogs={[]} sets={[
  { weightKg: 0, repetitions: 0, durationSeconds: 24 },
  { weightKg: 0, repetitions: 0, durationSeconds: 22 },
  { weightKg: 0, repetitions: 0, durationSeconds: 18 },
]} />);
assert.doesNotMatch(timedComplete, /Cronómetro de la serie/);
assert.match(timedComplete, /Todas las series completadas/);
assert.match(timedComplete, /00:24/);
assert.match(timedComplete, /00:22/);
assert.match(timedComplete, /00:18/);

const lateralPlank = renderToStaticMarkup(<OrbitSession {...common} exercise={{ ...exercise, name: "Plancha lateral", repetitions: "30 segundos" }} timed previousLogs={[]} />);
assert.match(lateralPlank, /Cronómetro de la serie/);
assert.doesNotMatch(lateralPlank, /Temporizador de descanso/);
const otherTimed = renderToStaticMarkup(<OrbitSession {...common} exercise={{ ...exercise, name: "Otro ejercicio", repetitions: "30 segundos" }} timed previousLogs={[]} />);
assert.match(otherTimed, /Cronómetro de la serie/);
assert.match(otherTimed, /Temporizador de descanso/);

const noRest = renderToStaticMarkup(<OrbitSession {...common} exercise={{ ...exercise, restSeconds: 0 }} />);
assert.match(noRest, /Este ejercicio no tiene descanso programado/);
assert.doesNotMatch(noRest, /Iniciar descanso/);
assert.doesNotMatch(noRest, /Inícialo manualmente/);

const completion = renderToStaticMarkup(<OrbitCompletion duration={12} exerciseCount={2} preview recordNames={[]} streak={0} />);
assert.match(completion, /no se ha guardado ningún dato/);
assert.match(completion, /12/);
assert.match(completion, /href="\/preview-entrenamiento-completo"/);
const realCompletion = renderToStaticMarkup(<OrbitCompletion duration={12} exerciseCount={2} preview={false} recordNames={["Sentadilla"]} streak={2} />);
assert.match(realCompletion, /datos registrados han quedado guardados/);
assert.match(realCompletion, /récord personal/);
assert.match(realCompletion, /mejor peso en Sentadilla/);
assert.match(realCompletion, /Racha actual: 2 días/);
assert.match(realCompletion, /href="\/dashboard"/);
assert.doesNotMatch(realCompletion, /preview-entrenamiento-completo/);
console.log("Entrenamiento Órbita: pruebas correctas.");
