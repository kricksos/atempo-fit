import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { adaptationProposalFromResponse, adaptationsFromSnapshot, WorkoutAdaptationNotice } from "../src/components/workout-adaptation-notice";
import { WorkoutDistributionSelector } from "../src/components/workout-distribution-selector";
import { WorkoutIntro } from "../src/components/workout-intro";
import { WorkoutInjuryNotice } from "../src/components/workout-injury-notice";

const selector = renderToStaticMarkup(<WorkoutDistributionSelector days={3} value="torso_leg_torso" onChange={() => {}} />);
assert.match(selector, /Cuerpo completo/);
assert.match(selector, /Torso · Pierna · Torso/);
assert.match(selector, /aria-pressed="true"[^>]*>[\s\S]*Torso · Pierna · Torso/);
const selectorFour = renderToStaticMarkup(<WorkoutDistributionSelector days={4} value="full_body" onChange={() => {}} />);
assert.match(selectorFour, /Por grupos musculares/);
assert.match(selectorFour, /Hombros y prioridades/);
const fourDayCards = selectorFour.match(/<button\b[\s\S]*?<\/button>/g) ?? [];
assert.equal(fourDayCards.filter((card) => card.includes("Recomendada")).length, 1);
assert.match(fourDayCards.find((card) => card.includes("Por grupos musculares")) ?? "", /Recomendada/);
assert.match(fourDayCards.find((card) => card.includes("Cuerpo completo")) ?? "", /aria-pressed="true"/);
const selectorFive = renderToStaticMarkup(<WorkoutDistributionSelector days={5} value="upper_lower_push_pull" onChange={() => {}} />);
assert.match(selectorFive, /Por grupos musculares/);
assert.match(selectorFive, /Torso · Piernas · Empuje · Tracción/);
assert.match(selectorFive, /Piernas B/);
const selectorSix = renderToStaticMarkup(<WorkoutDistributionSelector days={6} value="push_pull_legs" onChange={() => {}} />);
const sixDayCards = selectorSix.match(/<button\b[\s\S]*?<\/button>/g) ?? [];
assert.equal(sixDayCards.length, 2);
assert.match(sixDayCards.find((card) => card.includes("Empuje · Tracción · Piernas")) ?? "", /aria-pressed="true"/);
assert.match(sixDayCards.find((card) => card.includes("Empuje · Tracción · Piernas")) ?? "", /Recomendada/);
assert.match(sixDayCards.find((card) => card.includes("Por grupos musculares")) ?? "", /Hombros y core/);

const adaptations = [{ dayIndex: 1, dayName: "Full Body A", plannedExercises: 6, actualExercises: 5, unfilled: ["gemelos"] }];
assert.deepEqual(adaptationsFromSnapshot({ workout_adaptations: adaptations }), adaptations);
assert.deepEqual(adaptationsFromSnapshot({}), []);
assert.deepEqual(adaptationsFromSnapshot(null), []);
const notice = renderToStaticMarkup(<WorkoutAdaptationNotice adaptations={adaptations} />);
assert.match(notice, /5 ejercicios incluidos/);
assert.match(notice, /gemelos/);
assert.match(notice, /no son equivalentes/);
const supplementedNotice = renderToStaticMarkup(<WorkoutAdaptationNotice adaptations={[{
  dayIndex: 1, dayName: "Cuerpo completo A", plannedExercises: 8, actualExercises: 7, unfilled: ["Remo"],
}]} />);
assert.match(supplementedNotice, /7 ejercicios incluidos/);
assert.match(supplementedNotice, /Plazas sin cubrir: Remo/);
assert.doesNotMatch(supplementedNotice, /7 de 8 ejercicios/);
const coverage = [{ kind: "coverage" as const, missingGroups: ["bíceps", "gemelos"] }];
const proposedDays = [{ name: "Torso", exercises: [{ name: "Press banca", sets: 2, repetitions: "8-10", restSeconds: 90 }] }];
const details = { structure: "Rutina propuesta", days: proposedDays };
assert.deepEqual(adaptationsFromSnapshot({ workout_adaptations: coverage }), coverage);
const coverageNotice = renderToStaticMarkup(<WorkoutAdaptationNotice adaptations={coverage} />);
assert.match(coverageNotice, /Tu rutina tiene adaptaciones/);
assert.match(coverageNotice, /Sin ejercicio principal programado para/);
assert.match(coverageNotice, /bíceps, gemelos/);
assert.doesNotMatch(coverageNotice, /plazas previstas/);
assert.deepEqual(adaptationProposalFromResponse({ action: "adaptation_required", adaptations: coverage, adaptationToken: "a".repeat(64), ...details })?.adaptations, coverage);
const proposedNotice = renderToStaticMarkup(<WorkoutAdaptationNotice adaptations={coverage} proposal={details} />);
assert.match(proposedNotice, /Press banca · 2 series · 8-10 · 90 s descanso/);
assert.match(proposedNotice, /Torso · 9 min aprox\./);
assert.throws(() => adaptationProposalFromResponse({ action: "adaptation_required", adaptations: coverage, adaptationToken: "a".repeat(64) }));
assert.equal(renderToStaticMarkup(<WorkoutAdaptationNotice adaptations={[]} />), "");
const review = [{ kind: "review" as const, reasons: ["Consulta a un profesional antes de realizar esta rutina."] }];
assert.deepEqual(adaptationsFromSnapshot({ workout_adaptations: review }), review);
assert.deepEqual(adaptationProposalFromResponse({ action: "adaptation_required", adaptations: review, adaptationToken: "a".repeat(64), ...details })?.adaptations, review);
assert.match(renderToStaticMarkup(<WorkoutAdaptationNotice adaptations={review} />), /Consulta a un profesional/);
const intro = { workoutName: "Rutina", exercises: [], onStart: () => {}, navigation: null };
const injuryIntro = renderToStaticMarkup(<WorkoutIntro {...intro} hasInjury />);
assert.match(injuryIntro, /Ten en cuenta tu lesión o molestia/);
assert.match(injuryIntro, /profesional sanitario antes de entrenar/);
assert.match(injuryIntro, /Si un ejercicio provoca dolor o síntomas, detente/);
assert.doesNotMatch(renderToStaticMarkup(<WorkoutIntro {...intro} />), /Ten en cuenta tu lesión o molestia/);
const injuryProps = { restrictions: ["shoulder_injury", "knee_injury"], planSource: "auto", planSnapshot: { restrictions: ["knee_injury", "shoulder_injury"] }, reviewNeeded: false };
const automaticInjuryNotice = renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} />);
assert.match(automaticInjuryNotice, /Hombro · Rodilla/);
assert.match(automaticInjuryNotice, /rutina automática se generó teniendo en cuenta/);
assert.match(automaticInjuryNotice, /podría no ser adecuada para ti/);
assert.match(automaticInjuryNotice, /pueden limitar los ejercicios disponibles/);
assert.match(automaticInjuryNotice, /músculos o del tiempo sin cubrir/);
assert.match(automaticInjuryNotice, /carga y la recuperación no se han evaluado individualmente/);
const incompleteInjuryNotice = renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} planSnapshot={{
  ...injuryProps.planSnapshot, workout_adaptations: [
    { kind: "coverage", missingGroups: ["pecho", "espalda"] },
    { kind: "review", reasons: ["Revisa el volumen semanal de series directas."] },
  ],
}} />);
assert.match(incompleteInjuryNotice, /no hay trabajo directo de: pecho, espalda/);
assert.match(incompleteInjuryNotice, /Ver detalles de la rutina/);
assert.match(incompleteInjuryNotice, /Revisa el volumen semanal de series directas/);
assert.match(automaticInjuryNotice, /profesional sanitario antes de entrenar/);
assert.match(automaticInjuryNotice, /detente ante dolor o síntomas/);
for (const planSource of ["manual", "copied"]) {
  const manualNotice = renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} planSource={planSource} />);
  assert.match(manualNotice, /rutina manual, los ejercicios no se comprueban automáticamente con tus lesiones o molestias/);
  assert.match(manualNotice, /podrían causar dolor o agravar tus síntomas/);
  assert.doesNotMatch(manualNotice, /pueden limitar los ejercicios disponibles/);
  assert.match(manualNotice, /profesional sanitario antes de entrenar/);
  assert.doesNotMatch(manualNotice, /rutina automática se generó/);
}
const regeneratedManual = renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} planSource="manual" planSnapshot={{ ...injuryProps.planSnapshot, workout_adaptations: [] }} />);
assert.match(regeneratedManual, /rutina automática se generó/);
for (const changed of [{ planSnapshot: { restrictions: ["shoulder_injury"] } }, { planSnapshot: null }, { reviewNeeded: true }]) {
  const staleNotice = renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} {...changed} />);
  assert.match(staleNotice, /No podemos confirmar/);
  assert.match(staleNotice, /Revisar mi rutina/);
  assert.match(staleNotice, /href="\/checkin\?mode=workout"/);
  assert.doesNotMatch(staleNotice, /rutina automática se generó/);
}
const unknownNotice = renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} restrictions={["shoulder_injury", "unknown_injury"]} />);
assert.match(unknownNotice, /Hombro · Otra restricción sin identificar/);
assert.match(unknownNotice, /No podemos confirmar/);
assert.equal(renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} restrictions={[]} />), "");
assert.doesNotMatch(renderToStaticMarkup(<WorkoutInjuryNotice {...injuryProps} planSource={null} />), /rutina automática se generó|rutina manual/);
console.log("Aviso de adaptación y recuperación de la versión: pruebas correctas.");
