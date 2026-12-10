import type { PlanningCatalogExercise } from "@/lib/exercise-catalog";
import { normalizeSummaryMuscle } from "@/lib/exercise-muscles";
import { mainMovement } from "./movement-patterns";

const shoulderPrimary = new Set([
  "Elevación en plano escapular con mancuernas", "Elevaciones laterales",
  "Elevaciones laterales con banda elástica", "Elevaciones laterales con mancuernas", "Elevación lateral a un brazo con recipiente de agua",
  "Flexiones en pica", "Press Arnold con mancuernas", "Press de hombros a un brazo con mancuerna",
  "Press de hombros con banda elástica", "Press de hombros con mancuernas", "Press de hombros a un brazo con botella de agua",
  "Press de hombros en máquina Smith", "Press de hombros en polea", "Press militar con barra",
  "Press militar con mancuernas", "Press militar de pie",
]);
const shoulderSecondary = new Set([
  "Ángeles inversos tumbado", "Aperturas de banda para espalda alta", "Aperturas posteriores con mancuernas",
  "Elevación de brazos en T tumbado", "Elevación de brazos en W tumbado", "Elevación de brazos en Y tumbado",
  "Elevación posterior tumbado con mancuernas", "Elevaciones frontales", "Face pull", "Face pull en polea",
  "Pájaros con mancuernas de pie", "Remo vertical de pie con mancuernas",
]);
const coreExercises = new Set([
  "Abdominal bicicleta", "Crunch abdominal", "Crunch en máquina", "Crunch en polea", "Crunch inverso",
  "Elevación de piernas colgado", "Encogimientos abdominales", "Estabilización de core tumbado",
  "Extensión alterna de brazo y pierna en cuadrupedia", "Giro de leñador en polea de pie",
  "Giro de tronco en polea de pie", "Giro ruso", "Pallof press", "Paseo del granjero con mancuernas",
  "Patada de tijera", "Plancha", "Plancha abdominal", "Plancha con toque de hombro", "Plancha lateral",
  "Press Pallof en polea",
]);
const advancedKnee = new Set([
  "Sentadilla cosaca", "Sentadilla búlgara con mancuernas", "Subida lateral al escalón",
  "Zancada cruzada hacia atrás", "Zancada lateral sin carga",
]);
const advancedHip = new Set([
  "Buenos días", "Buenos días con barra", "Peso muerto a una pierna con mancuerna", "Marcha en puente de glúteos",
]);
const fallbackPush = new Set([
  "Flexiones con rodillas apoyadas", "Flexiones en pared", "Flexiones con manos juntas",
  "Flexiones con pies elevados", "Fondos para pecho",
]);

// A lower tier is preferred before seeking variety or external resistance.
export function twoDayCandidateTier(exercise: PlanningCatalogExercise, slot: number, day: number): number | null {
  const muscle = exercise.primaryMuscle && normalizeSummaryMuscle(exercise.primaryMuscle);
  const movement = mainMovement(exercise.name);
  if (slot === 0 && movement === "knee" && (muscle === "quadriceps" || muscle === "glutes")) {
    return Number(advancedKnee.has(exercise.name));
  }
  if (slot === 1 && movement === "hip" && (muscle === "hamstrings" || muscle === "glutes" || muscle === "lower_back")) {
    return Number(advancedHip.has(exercise.name));
  }
  if (slot === 2 && movement === "push" && muscle === "pectorals") {
    return Number(fallbackPush.has(exercise.name));
  }
  if (slot === 3 && muscle === "lats") {
    if (exercise.name === "Remo renegado con mancuernas") return 1;
    if (movement === "pull") return 0;
  }
  if (slot === 4 && muscle === "deltoids") {
    if (shoulderPrimary.has(exercise.name)) return 0;
    if (shoulderSecondary.has(exercise.name)) return 1;
  }
  if (slot === 5 && muscle === (day === 0 ? "biceps" : "triceps")) return 0;
  if (slot === 6 && muscle === "core" && coreExercises.has(exercise.name)) return 0;
  return null;
}

export function twoDayTimedCore(name: string) {
  return name.startsWith("Plancha") || name === "Paseo del granjero con mancuernas";
}

const aliases: Record<string, string> = {
  "Press banca": "Press banca con barra",
  Sentadilla: "Sentadilla con barra",
  Flexiones: "Flexiones de pecho",
  "Remo a un brazo con mancuerna": "Remo con mancuerna",
  "Empuje de cadera con barra": "Hip thrust",
  "Curl de biceps": "Curl de bíceps con mancuernas",
  "Curl martillo": "Curl martillo con mancuernas",
  "Face pull": "Face pull en polea",
  "Encogimientos abdominales": "Crunch abdominal",
  Plancha: "Plancha abdominal",
};

export function twoDayVarietyKey(name: string) {
  return aliases[name] ?? name;
}
