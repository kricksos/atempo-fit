"use client";

import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { foodRestrictionOptions } from "@/lib/food-restrictions";
import { EquipmentSelector } from "@/components/equipment-selector";
import { WorkoutDistributionSelector } from "@/components/workout-distribution-selector";
import { QuestionnaireOption, QuestionnaireShell, QuestionnaireStep, questionnaireFocus } from "@/components/questionnaire-workspace";
import { homeEquipmentOptions } from "@/lib/exercise-equipment";
import { injuryOptions } from "@/lib/injuries";
import { priorityOptions, priorityQuestionDescription, togglePrioritySelection } from "@/lib/priorities";
import { trainingPlaces } from "@/lib/training-place";
import { isFiveDayDistribution, isFourDayDistribution, isSixDayDistribution, isWorkoutDistribution } from "@/lib/workout-distribution";
import { experienceChoiceFor, experienceChoiceFromAnswer, experienceChoices } from "@/lib/training-experience";

const questions = [
  { key: "goal", title: "¿Cuál es tu objetivo principal?", description: "Elegiremos el punto de partida que mejor encaja contigo.", type: "single_select", options: ["Ganar masa muscular", "Perder grasa", "Recomposición corporal", "Mantener peso", "Mejorar rendimiento", "Mejorar salud general"] },
  { key: "sex", title: "¿Cómo te identificas?", description: "Lo utilizaremos únicamente para personalizar los cálculos iniciales.", type: "single_select", options: ["Hombre", "Mujer"] },
  { key: "age", title: "¿Qué edad tienes?", description: "Una referencia importante para adaptar tu propuesta.", type: "number", unit: "años" },
  { key: "height", title: "¿Cuánto mides?", description: "Puedes introducir tu altura en centímetros.", type: "number", unit: "cm" },
  { key: "weight", title: "¿Cuál es tu peso actual?", description: "No buscamos juzgarte, solo conocer tu punto de partida.", type: "number", unit: "kg" },
  { key: "target_weight", title: "¿A qué peso te gustaría llegar?", description: "Es opcional. Tu objetivo también puede ser sentirte mejor y rendir más.", type: "number", unit: "kg" },
  { key: "training_readiness", title: "¿Cómo describirías tu experiencia y continuidad entrenando fuerza?", description: "Ten en cuenta tanto el tiempo que llevas entrenando como las pausas recientes.", type: "single_select", options: experienceChoices.map((choice) => choice.value) },
  { key: "days_per_week", title: "¿Cuántos días puedes entrenar?", description: "Elegiremos una frecuencia sostenible para tu semana.", type: "single_select", options: ["2 días", "3 días", "4 días", "5 días", "6 días"] },
  { key: "workout_planning_mode", title: "¿Cómo quieres empezar tu rutina?", description: "Puedes dejar que Atempo Fit la prepare por ti o crearla a tu manera desde tu dashboard.", type: "single_select", options: ["Automática", "Manual"] },
  { key: "injuries", title: "¿Tienes alguna lesión o limitación?", description: "La seguridad está por encima de cualquier objetivo.", type: "multi_select", options: injuryOptions },
  { key: "priorities", title: "¿Qué zonas te gustaría priorizar?", description: "Puedes elegir hasta dos o continuar sin preferencias. También trabajaremos el resto del cuerpo.", type: "multi_select", options: ["Ninguna", ...priorityOptions] },
  { key: "workout_distribution", title: "¿Cómo quieres organizar tus 3 días?", description: "Elige cómo repartir tu entrenamiento. Ambas opciones trabajan todo el cuerpo a lo largo de la semana.", type: "single_select", options: ["full_body", "torso_leg_torso"] },
  { key: "workout_distribution_four", title: "¿Cómo quieres organizar tus 4 días?", description: "Elige cómo repartir tu entrenamiento a lo largo de la semana.", type: "single_select", options: ["full_body", "muscle_groups"] },
  { key: "workout_distribution_five", title: "¿Cómo quieres organizar tus 5 días?", description: "Las dos opciones incluyen dos sesiones de piernas con distinto énfasis.", type: "single_select", options: ["muscle_groups", "upper_lower_push_pull"] },
  { key: "workout_distribution_six", title: "¿Cómo quieres organizar tus 6 días?", description: "Elige cómo repartir las sesiones. Las dos opciones incluyen dos días de piernas con distinto énfasis.", type: "single_select", options: ["muscle_groups", "push_pull_legs"] },
  { key: "session_duration", title: "¿Cuánto tiempo puedes dedicar al entrenamiento de fuerza en cada sesión?", description: "Orientativo (hasta un 10 % más): incluye calentamiento, descansos y abdominales. El cardio va aparte y es opcional, aunque puede ser importante según tu objetivo.", type: "single_select", options: ["30 minutos", "45 minutos", "60 minutos", "90 minutos"] },
  { key: "training_place", title: "¿Dónde entrenas habitualmente?", description: "Si entrenas en casa, después podrás indicar tu material.", type: "single_select", options: trainingPlaces.map((place) => place.value) },
  { key: "training_equipment", title: "¿Qué material tienes en casa?", description: "Marca el material básico del que dispones o elige «Sin material».", type: "multi_select", options: ["Sin material", ...homeEquipmentOptions.map((option) => option.label)] },
  { key: "daily_activity", title: "¿Cómo es tu actividad diaria?", description: "Nos ayuda a estimar tus calorías diarias. Piensa en cuánto te mueves fuera de tus entrenamientos.", type: "single_select", options: ["Trabajo sentado", "Algo activo", "Activo", "Trabajo físico exigente"] },
  { key: "diet", title: "¿Cómo definirías tu alimentación?", description: "No hay una respuesta correcta: buscamos que el plan sea realista.", type: "single_select", options: ["Omnívoro", "Vegetariano", "Vegano", "Otra"] },
  { key: "food_restrictions", title: "¿Tienes alergias o intolerancias alimentarias?", description: "Marca las que debamos evitar; puedes elegir varias. Las tendremos en cuenta al preparar tu dieta.", type: "multi_select", options: foodRestrictionOptions },
  { key: "meal_count", title: "¿Cuántas comidas puedes hacer al día?", description: "Distribuiremos tu dieta según el número de comidas que encaja de verdad con tu rutina.", type: "single_select", options: ["3 comidas", "4 comidas", "5 comidas", "6 comidas"] },
] as const;

const optionalQuestionKeys = new Set(["target_weight", "priorities"]);
const startingQuestions = new Set(["goal", "sex", "age", "height", "weight", "target_weight"]);
const trainingQuestions = new Set(["training_readiness", "days_per_week", "session_duration", "training_place", "training_equipment", "workout_planning_mode", "workout_distribution", "workout_distribution_four", "workout_distribution_five", "workout_distribution_six", "injuries", "priorities"]);

const optionDescriptions: Record<string, Record<string, string>> = {
  goal: {
    "Ganar masa muscular": "Aumentar músculo y fuerza de forma progresiva.",
    "Perder grasa": "Reducir grasa corporal manteniendo el máximo rendimiento posible.",
    "Recomposición corporal": "Mejorar tu composición corporal ganando músculo y perdiendo grasa.",
    "Mantener peso": "Conservar tu peso mientras mejoras hábitos, fuerza y condición física.",
    "Mejorar rendimiento": "Entrenar para moverte mejor, rendir más y sentirte más capaz.",
    "Mejorar salud general": "Construir una base sostenible de movimiento, energía y bienestar.",
  },
  training_place: Object.fromEntries(trainingPlaces.map((place) => [place.value, place.description])),
  daily_activity: {
    "Trabajo sentado": "Paso la mayor parte del día sentado y me muevo poco.",
    "Algo activo": "Camino o estoy de pie a ratos, pero paso parte del día sentado.",
    "Activo": "Paso buena parte del día de pie o caminando.",
    "Trabajo físico exigente": "Mi día incluye esfuerzo físico frecuente o intenso.",
  },
  diet: {
    Omnívoro: "Comes de todo: carne, pescado, huevos, lácteos y vegetales.",
    Vegetariano: "Sin carne ni pescado; sí huevos y lácteos.",
    Vegano: "Sin ningún producto de origen animal: ni carne, ni pescado, ni huevos, ni lácteos.",
    Otra: "Otro patrón (por ejemplo, sin gluten o sin lactosa). Indica alergias e intolerancias en la siguiente pregunta.",
  },
};

type Answer = string | number | string[];

export default function OnboardingPage() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileConverted, setProfileConverted] = useState(false);
  const [sessionCompleted, setSessionCompleted] = useState(false);

  const visibleQuestions = questions
    .filter((item) => item.key !== "training_equipment" || answers.training_place !== "Gimnasio")
    .filter((item) => item.key !== "priorities" || answers.workout_planning_mode === "Automática")
    .filter((item) => item.key !== "workout_distribution" || (answers.days_per_week === "3 días" && answers.workout_planning_mode === "Automática"))
    .filter((item) => item.key !== "workout_distribution_four" || (answers.days_per_week === "4 días" && answers.workout_planning_mode === "Automática"))
    .filter((item) => item.key !== "workout_distribution_five" || (answers.days_per_week === "5 días" && answers.workout_planning_mode === "Automática"))
    .filter((item) => item.key !== "workout_distribution_six" || (answers.days_per_week === "6 días" && answers.workout_planning_mode === "Automática"));
  const question = visibleQuestions[currentIndex];
  const currentAnswer = answers[question.key] ?? (question.key === "workout_distribution" ? "full_body" : question.key === "workout_distribution_four" || question.key === "workout_distribution_five" ? "muscle_groups" : question.key === "workout_distribution_six" ? "push_pull_legs" : undefined);
  const progress = Math.round(((currentIndex + 1) / visibleQuestions.length) * 100);
  const hasCurrentAnswer = Array.isArray(currentAnswer) ? currentAnswer.length > 0 : currentAnswer !== undefined && currentAnswer !== "";
  const category = startingQuestions.has(question.key) ? "Tu punto de partida" : trainingQuestions.has(question.key) ? "Tu entrenamiento" : "Tu día a día";
  const recommendedDays = experienceChoiceFromAnswer(answers.training_readiness)?.group === "beginner" ? "3 días" : "4 días";
  const selectedPriorities = Array.isArray(answers.priorities) ? answers.priorities.filter((label) => label !== "Ninguna") : [];

  useEffect(() => {
    const shouldRestart = new URLSearchParams(window.location.search).get("restart") === "1";
    if (shouldRestart) {
      window.sessionStorage.removeItem("momentum_onboarding_token");
      window.localStorage.removeItem("momentum_onboarding_token");
    }
    const storedToken = shouldRestart
      ? null
      : window.sessionStorage.getItem("momentum_onboarding_token") ?? window.localStorage.getItem("momentum_onboarding_token");

    const sessionRequest = storedToken
      ? Promise.resolve({ sessionToken: storedToken })
      : fetch("/api/onboarding/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ restart: shouldRestart }),
        }).then(async (response) => {
          if (!response.ok) throw new Error("No hemos podido iniciar tu sesión.");
          return response.json();
        });

    sessionRequest
      .then(async (response) => {
        return response;
      })
      .then((data: { sessionToken: string }) => {
        window.sessionStorage.setItem("momentum_onboarding_token", data.sessionToken);
        window.localStorage.setItem("momentum_onboarding_token", data.sessionToken);
        setSessionToken(data.sessionToken);
      })
      .catch(() => setError("No hemos podido iniciar tu plan. Inténtalo de nuevo en unos segundos."))
      .finally(() => setIsLoading(false));
  }, []);

  function selectAnswer(value: Answer) {
    if (question.type === "multi_select") {
      setError(null);
      const selected = Array.isArray(currentAnswer) ? currentAnswer : [];
      if (question.key === "priorities") {
        const next = togglePrioritySelection(selected, String(value));
        if (!next) { setError("Puedes elegir hasta dos zonas prioritarias."); return; }
        setAnswers((previous) => ({ ...previous, [question.key]: next }));
        return;
      }
      if (value === "Ninguna" || value === "Sin material") {
        setAnswers((previous) => ({ ...previous, [question.key]: [String(value)] }));
        return;
      }
      const selectedWithoutNone = selected.filter((item) => item !== "Ninguna" && item !== "Sin material");
      const nextValue = selected.includes(String(value))
        ? selectedWithoutNone.filter((item) => item !== String(value))
        : [...selectedWithoutNone, String(value)];
      setAnswers((previous) => ({ ...previous, [question.key]: nextValue }));
      return;
    }

    setAnswers((previous) => question.key === "training_place" && previous.training_place !== value
      ? { ...previous, training_place: value, training_equipment: [] }
      : { ...previous, [question.key]: value });
  }

  async function completeOnboarding() {
    if (!sessionToken) return;

    if (!sessionCompleted) {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken }),
      });

      if (!response.ok) throw new Error("No hemos podido completar tu perfil. Comprueba tu conexión e inténtalo de nuevo.");
      setSessionCompleted(true);
    }
    const conversionResponse = await fetch("/api/onboarding/convert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionToken }),
    });

    const conversion = (await conversionResponse.json()) as { converted?: boolean; planningMode?: "auto" | "manual" };
    if (!conversionResponse.ok) throw new Error("No hemos podido terminar de guardar tu perfil. Comprueba tu conexión e inténtalo de nuevo.");
    if (typeof conversion.converted !== "boolean") throw new Error("No hemos podido confirmar que tu perfil esté completo. Inténtalo de nuevo.");

    if (conversion.converted) {
      setProfileConverted(true);
      window.sessionStorage.removeItem("momentum_onboarding_token");
      window.localStorage.removeItem("momentum_onboarding_token");
    }

    if (conversion.converted && conversion.planningMode !== "manual") {
      router.push("/plans/generate?from=onboarding");
      return;
    }

    router.push(conversion.converted && conversion.planningMode === "manual" ? "/workout/builder" : "/preview");
  }

  async function goNext() {
    const hasAnswer = Array.isArray(currentAnswer) ? currentAnswer.length > 0 : currentAnswer !== undefined && currentAnswer !== "";
    if (!hasAnswer && !optionalQuestionKeys.has(question.key)) return;
    if (!sessionToken) return;

    if (!hasAnswer && question.key !== "priorities") {
      setCurrentIndex((index) => Math.min(index + 1, visibleQuestions.length - 1));
      return;
    }

    setIsSaving(true);
    setError(null);

    async function saveAnswer(token: string, key = question.key, value = currentAnswer, answerType = question.type) {
      return fetch("/api/onboarding/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: token, questionKey: key, answerValue: value ?? (key === "priorities" ? [] : null), answerType }),
      });
    }

    try {
      if (sessionCompleted) {
        await completeOnboarding();
        return;
      }
      let response = await saveAnswer(sessionToken);

      if (response.status === 401) {
        if (currentIndex === visibleQuestions.length - 1) {
          await completeOnboarding();
          return;
        }
        const newSessionResponse = await fetch("/api/onboarding/session", { method: "POST" });
        if (!newSessionResponse.ok) throw new Error("No hemos podido reiniciar tu sesión.");
        const newSession = await newSessionResponse.json() as { sessionToken: string };
        for (const previousQuestion of visibleQuestions.slice(0, currentIndex)) {
          const previousAnswer = answers[previousQuestion.key];
          if (previousAnswer === undefined || previousAnswer === "") continue;
          const backfillResponse = await saveAnswer(newSession.sessionToken, previousQuestion.key, previousAnswer, previousQuestion.type);
          if (!backfillResponse.ok) throw new Error("No hemos podido recuperar tus respuestas anteriores. Inténtalo de nuevo.");
        }
        window.sessionStorage.setItem("momentum_onboarding_token", newSession.sessionToken);
        window.localStorage.setItem("momentum_onboarding_token", newSession.sessionToken);
        setSessionToken(newSession.sessionToken);
        response = await saveAnswer(newSession.sessionToken);
      }

      if (!response.ok) throw new Error("No hemos podido guardar tu respuesta.");
      if (currentIndex === visibleQuestions.length - 1) {
        await completeOnboarding();
      } else {
        setCurrentIndex((index) => Math.min(index + 1, visibleQuestions.length - 1));
      }
    } catch (caught) {
      setError(caught instanceof Error && !(caught instanceof TypeError) ? caught.message : "No hemos podido guardar tu progreso. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <main className="grid min-h-screen place-items-center bg-[#f4f6f8] text-[#173b44]"><LoaderCircle className="animate-spin" aria-label="Cargando" /></main>;

  if (isComplete) {
    const summary: Array<[string, Answer | undefined]> = [
      ["Objetivo", answers.goal],
      ["Experiencia y continuidad", experienceChoiceFromAnswer(answers.training_readiness)?.label ?? experienceChoiceFor(answers.experience)?.label ?? "Pendiente"],
      ["Disponibilidad", answers.days_per_week],
      ["Duración", answers.session_duration],
      ["Entorno", answers.training_place],
    ];

    return (
      <main className="app-canvas min-h-screen bg-[#f4f1e9] px-5 py-6 text-[#18231f] sm:px-8 sm:py-8">
        <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-5xl flex-col">
          <header className="flex items-center justify-between"><Link href="/" className="flex items-center gap-3" aria-label="Volver a Atempo Fit"><span className="grid size-10 place-items-center rounded-xl bg-[#18231f] text-[#d7f36b] shadow-[0_8px_20px_rgba(24,35,31,0.14)]"><Sparkles size={18} /></span><span className="font-semibold">Atempo Fit</span></Link><span className="rounded-full border border-[#d3dbcf] bg-[#f8f7f1] px-3 py-1.5 text-sm text-[#68736b]">Perfil completado</span></header>
          <section className="flex flex-1 flex-col justify-center py-12"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#819078]">Tu punto de partida</p><h1 className="mt-5 max-w-2xl text-5xl font-semibold leading-tight tracking-[-0.06em] sm:text-7xl">Ya tenemos una dirección.</h1><p className="mt-5 max-w-xl text-lg leading-8 text-[#68736b]">Hemos reunido lo importante para preparar una propuesta que encaje contigo.</p><div className="mt-10 grid gap-3 sm:grid-cols-2">{summary.map(([label, value]) => <div key={label} className="rounded-2xl border border-[#d3dbcf] bg-[#f8f7f1] p-5 shadow-[0_10px_24px_rgba(50,65,49,0.04)]"><p className="text-sm text-[#819078]">{label}</p><p className="mt-2 font-semibold">{Array.isArray(value) ? value.join(", ") : value || "Pendiente"}</p></div>)}</div><div className="mt-6 rounded-2xl bg-[#18231f] p-6 text-[#f6f4ed] shadow-[0_20px_40px_rgba(24,35,31,0.16)]"><p className="text-sm text-[#b9c2b7]">Siguiente paso</p><h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">Desbloquea tu planificación completa.</h2><p className="mt-3 max-w-lg leading-7 text-[#c8d0c5]">La rutina, la dieta y el seguimiento estarán disponibles al crear tu cuenta gratuita.</p><Link href="/register" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#d7f36b] px-5 py-3 text-sm font-semibold text-[#18231f]">Crear mi cuenta gratuita <ArrowRight size={16} /></Link></div></section>
        </div>
      </main>
    );
  }

  return (
    <QuestionnaireShell badge={`Paso ${currentIndex + 1} de ${visibleQuestions.length}`}>
      <QuestionnaireStep
        category={category}
        title={question.title}
        description={question.key === "priorities" ? priorityQuestionDescription(question.description, answers.injuries) : question.key === "days_per_week" ? `Por tu experiencia, recomendamos ${recommendedDays}. Elige los días que puedas mantener en tu semana.` : question.description}
        progress={progress}
        onBack={() => setCurrentIndex((index) => Math.max(index - 1, 0))}
        onNext={goNext}
        backDisabled={currentIndex === 0 || isSaving || profileConverted || sessionCompleted}
        nextDisabled={isSaving || !sessionToken || profileConverted || (!hasCurrentAnswer && !optionalQuestionKeys.has(question.key))}
        saving={isSaving}
        status={error && <div role="alert" className="mt-6 text-sm font-medium text-[#a64e3c]"><p>{error}</p>{profileConverted && <Link href="/checkin?mode=workout" className="mt-4 inline-block font-semibold underline">Revisar el material de entrenamiento</Link>}</div>}
      >
        {question.type === "number" ? (
          <div className="mt-6 max-w-xs">
            <label htmlFor="questionnaire-number" className="text-sm font-semibold">
              {question.title} {optionalQuestionKeys.has(question.key) && <span className="font-normal text-[#71858c]">(opcional)</span>}
            </label>
            <div className="mt-2 flex items-center rounded-xl border border-[#dce6e8] bg-white pr-4 focus-within:border-[#08786f]">
              <input
                id="questionnaire-number"
                autoFocus
                type="number"
                value={typeof currentAnswer === "number" ? currentAnswer : ""}
                onChange={(event) => selectAnswer(event.target.value ? Number(event.target.value) : "")}
                className={`min-h-12 w-full rounded-xl bg-transparent px-4 text-sm outline-none ${questionnaireFocus}`}
                placeholder="0"
              />
              <span className="text-sm text-[#71858c]">{question.unit}</span>
            </div>
            {optionalQuestionKeys.has(question.key) && <p className="mt-2 text-xs leading-5 text-[#71858c]">Puedes continuar sin responder.</p>}
          </div>
        ) : question.key === "training_equipment" ? (
          <EquipmentSelector selected={Array.isArray(currentAnswer) ? currentAnswer : []} onSelect={selectAnswer} variant="questionnaire" />
        ) : question.key === "workout_distribution" && isWorkoutDistribution(currentAnswer) ? (
          <WorkoutDistributionSelector days={3} value={currentAnswer} onChange={selectAnswer} priorities={selectedPriorities} />
        ) : question.key === "workout_distribution_four" && isFourDayDistribution(currentAnswer) ? (
          <WorkoutDistributionSelector days={4} value={currentAnswer} onChange={selectAnswer} priorities={selectedPriorities} />
        ) : question.key === "workout_distribution_five" && isFiveDayDistribution(currentAnswer) ? (
          <WorkoutDistributionSelector days={5} value={currentAnswer} onChange={selectAnswer} priorities={selectedPriorities} />
        ) : question.key === "workout_distribution_six" && isSixDayDistribution(currentAnswer) ? (
          <WorkoutDistributionSelector days={6} value={currentAnswer} onChange={selectAnswer} priorities={selectedPriorities} />
        ) : (
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {question.options?.map((option) => {
              const experienceChoice = question.key === "training_readiness" ? experienceChoiceFromAnswer(option) : null;
              const selected = Array.isArray(currentAnswer) ? currentAnswer.includes(option) : currentAnswer === option;
              return <QuestionnaireOption key={option} label={experienceChoice?.label ?? option} selected={selected} onSelect={() => selectAnswer(option)} description={experienceChoice?.description ?? optionDescriptions[question.key]?.[option]} recommended={(question.key === "days_per_week" && option === recommendedDays) || (question.key === "session_duration" && option === "45 minutos")} />;
            })}
          </div>
        )}
      </QuestionnaireStep>
    </QuestionnaireShell>
  );
}
