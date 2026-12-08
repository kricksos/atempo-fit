"use client";

import { Activity, Check, HeartPulse, LoaderCircle, Moon, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PersonalizationStatus } from "@/components/personalization-status";
import { goalDirection } from "@/lib/goal-direction";

type Adherence = "low" | "medium" | "high";

export type ProgressCheckinSummary = {
  checked_in_at: string;
  energy_score: number;
  sleep_score: number;
  stress_score: number;
  soreness_score: number;
  training_adherence: Adherence;
  nutrition_adherence: Adherence;
  pain_present: boolean;
  pain_area: string | null;
  pain_severity: number | null;
  notes: string | null;
};

export type ProgressMeasurementSummary = {
  measuredAt: string;
  weightKg: number;
  waistCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
};

type ProgressCheckinFormProps = {
  latestCheckin: ProgressCheckinSummary | null;
  initialTargetWeightKg: number | null;
  latestMeasurement: ProgressMeasurementSummary | null;
  previousMeasurement: ProgressMeasurementSummary | null;
  primaryGoal: string;
  activeInjuries: string[];
  activeFoodRestrictions: string[];
  disablePersonalizationSave?: boolean;
  mode?: "combined" | "measurements" | "wellness";
  preview?: boolean;
};

const scoreOptions = ["1", "2", "3", "4", "5"];
const wellnessFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7550a4]";
const wellnessSurface = "rounded-[1.5rem] border border-[#e1e7eb] bg-white p-5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:p-6";
const adherenceOptions: Array<{ value: Adherence; label: string }> = [
  { value: "low", label: "Me costó" },
  { value: "medium", label: "A medias" },
  { value: "high", label: "Lo seguí bien" },
];

function scoreLabel(value: number) {
  return ["Muy bajo", "Bajo", "Normal", "Bien", "Muy bien"][value - 1] ?? "";
}

function amountLabel(value: number) {
  return ["Nada o muy poco", "Poco", "Moderado", "Bastante", "Mucho"][value - 1] ?? "";
}

function dateLabel(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
}

function formatValue(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function messageIndex(label: string, delta: number) {
  return [...label].reduce((total, character) => total + character.charCodeAt(0), Math.round(Math.abs(delta) * 10)) ;
}

export function ProgressCheckinForm({ latestCheckin, initialTargetWeightKg, latestMeasurement, previousMeasurement, primaryGoal, activeInjuries, activeFoodRestrictions, disablePersonalizationSave = false, mode = "combined", preview = false }: ProgressCheckinFormProps) {
  const router = useRouter();
  const [energyScore, setEnergyScore] = useState(String(latestCheckin?.energy_score ?? 3));
  const [sleepScore, setSleepScore] = useState(String(latestCheckin?.sleep_score ?? 3));
  const [stressScore, setStressScore] = useState(String(latestCheckin?.stress_score ?? 3));
  const [sorenessScore, setSorenessScore] = useState(String(latestCheckin?.soreness_score ?? 3));
  const [trainingAdherence, setTrainingAdherence] = useState<Adherence>(latestCheckin?.training_adherence ?? "medium");
  const [nutritionAdherence, setNutritionAdherence] = useState<Adherence>(latestCheckin?.nutrition_adherence ?? "medium");
  const [notes, setNotes] = useState(latestCheckin?.notes ?? "");
  const [weightInput, setWeightInput] = useState(latestMeasurement ? String(latestMeasurement.weightKg) : "");
  const [waistInput, setWaistInput] = useState(latestMeasurement?.waistCm ? String(latestMeasurement.waistCm) : "");
  const [chestInput, setChestInput] = useState(latestMeasurement?.chestCm ? String(latestMeasurement.chestCm) : "");
  const [armInput, setArmInput] = useState(latestMeasurement?.armCm ? String(latestMeasurement.armCm) : "");
  const [thighInput, setThighInput] = useState(latestMeasurement?.thighCm ? String(latestMeasurement.thighCm) : "");
  const [targetWeightInput, setTargetWeightInput] = useState(initialTargetWeightKg ? String(initialTargetWeightKg) : "");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const direction = goalDirection(primaryGoal);

  function feedbackFor(label: string, delta: number | null) {
    if (delta === null || Math.abs(delta) < 0.2) {
      const stableMessages = ["Estable", "Sin cambios relevantes", "Evolución registrada"];
      return { label: stableMessages[messageIndex(label, delta ?? 0) % stableMessages.length], tone: "text-[#526e69]", badge: "bg-[#edf3f6] text-[#526e69]", icon: "stable" as const };
    }
    const neutralWithGoal = direction === "neutral"
      || (direction === "up" && label === "Cintura")
      || (direction === "down" && label !== "Cintura" && label !== "Peso");
    if (neutralWithGoal) {
      const contextualMessages = ["Cambio compatible con tu objetivo", "Evolución registrada", "Lo interpretamos junto al resto"];
      return { label: contextualMessages[messageIndex(label, delta) % contextualMessages.length], tone: "text-[#526e69]", badge: "bg-[#edf3f6] text-[#526e69]", icon: delta > 0 ? "up" as const : "down" as const };
    }
    const positive = label === "Peso"
      ? direction === "up" ? delta > 0 : direction === "down" ? delta < 0 : false
      : direction === "up" ? delta > 0 : direction === "down" ? label === "Cintura" && delta < 0 : false;
    if (positive) {
      const positiveMessages = ["Muy bien", "Vas por buen camino", "Buena evolución", "Gran trabajo"];
      return { label: positiveMessages[messageIndex(label, delta) % positiveMessages.length], tone: "text-[#17655f]", badge: "bg-[#e5f5f2] text-[#145257]", icon: delta > 0 ? "up" as const : "down" as const };
    }
    const reviewMessages = ["Conviene revisarlo", "A revisar", "Podemos ajustarlo"];
    return { label: reviewMessages[messageIndex(label, delta) % reviewMessages.length], tone: "text-[#8a5128]", badge: "bg-[#f6e8de] text-[#7a3f1f]", icon: delta > 0 ? "up" as const : "down" as const };
  }

  async function submit() {
    if (preview) {
      setError(null);
      setMessage("Revisión simulada. No se ha guardado información ni se han cambiado planes.");
      return;
    }
    setIsSaving(true);
    setMessage(null);
    setError(null);
    let measurementSaved = false;
    let targetSaved = false;
    try {
      if (mode === "measurements" && !weightInput && (waistInput || chestInput || armInput || thighInput)) {
        setError("Introduce tu peso para guardar las medidas corporales.");
        return;
      }
      if (mode === "measurements" && !weightInput && !targetWeightInput) {
        setError("Introduce un peso o un peso objetivo para guardar.");
        return;
      }
      if (mode !== "wellness" && weightInput) {
        const measurementResponse = await fetch("/api/progress/weight", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            weightKg: Number(weightInput.replace(",", ".")),
            waistCm: waistInput ? Number(waistInput.replace(",", ".")) : undefined,
            chestCm: chestInput ? Number(chestInput.replace(",", ".")) : undefined,
            armCm: armInput ? Number(armInput.replace(",", ".")) : undefined,
            thighCm: thighInput ? Number(thighInput.replace(",", ".")) : undefined,
          }),
        });
        if (!measurementResponse.ok) {
          setError("Revisa el peso y las medidas antes de guardar.");
          return;
        }
        measurementSaved = true;
      }
      if (mode !== "wellness" && targetWeightInput) {
        const targetResponse = await fetch("/api/progress/target", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetWeightKg: Number(targetWeightInput.replace(",", ".")) }),
        });
        if (!targetResponse.ok) {
          setError(measurementSaved ? "La medición se ha guardado, pero no el peso objetivo. Revisa el objetivo e inténtalo de nuevo." : "Revisa el peso objetivo antes de guardar.");
          if (measurementSaved) router.refresh();
          return;
        }
        targetSaved = true;
      }
      if (mode === "measurements") {
        setMessage("Medición y objetivo guardados según los datos introducidos.");
        router.refresh();
        return;
      }
      const response = await fetch("/api/progress/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          energyScore: Number(energyScore),
          sleepScore: Number(sleepScore),
          stressScore: Number(stressScore),
          sorenessScore: Number(sorenessScore),
          trainingAdherence,
          nutritionAdherence,
          painPresent: false,
          notes,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError((measurementSaved || targetSaved ? "Las medidas introducidas se guardaron, pero la revisión no. " : "") + (typeof data.error === "string" ? data.error : "No hemos podido guardar tu revisión."));
        if (measurementSaved || targetSaved) router.refresh();
        return;
      }
      setMessage("Revisión guardada. Tendremos en cuenta estos datos antes de recomendar cambios.");
      setWeightInput("");
      setWaistInput("");
      setChestInput("");
      setArmInput("");
      setThighInput("");
      router.refresh();
    } catch {
      setError(measurementSaved || targetSaved ? "Algunos datos se guardaron, pero no hemos podido completar la operación. Revisa tus registros antes de reintentar." : "No hemos podido guardar los datos. Comprueba tu conexión e inténtalo de nuevo.");
      if (measurementSaved || targetSaved) router.refresh();
    } finally {
      setIsSaving(false);
    }
  }

  const measurementCards = latestMeasurement ? [
    { label: "Peso", value: latestMeasurement.weightKg, previous: previousMeasurement?.weightKg ?? null, unit: "kg" },
    { label: "Cintura", value: latestMeasurement.waistCm, previous: previousMeasurement?.waistCm ?? null, unit: "cm" },
    { label: "Pecho", value: latestMeasurement.chestCm, previous: previousMeasurement?.chestCm ?? null, unit: "cm" },
    { label: "Brazo", value: latestMeasurement.armCm, previous: previousMeasurement?.armCm ?? null, unit: "cm" },
    { label: "Muslo", value: latestMeasurement.thighCm, previous: previousMeasurement?.thighCm ?? null, unit: "cm" },
  ] : [];

  if (mode === "wellness") {
    const scores = [
      { key: "energy", label: "Energía", icon: Sparkles, value: energyScore, setValue: setEnergyScore },
      { key: "sleep", label: "Sueño", icon: Moon, value: sleepScore, setValue: setSleepScore },
      { key: "stress", label: "Estrés", icon: HeartPulse, value: stressScore, setValue: setStressScore },
      { key: "soreness", label: "Molestias musculares", icon: Activity, value: sorenessScore, setValue: setSorenessScore },
    ];
    const adherence = [
      { key: "training", label: "Entrenamiento", value: trainingAdherence, setValue: setTrainingAdherence },
      { key: "nutrition", label: "Alimentación", value: nutritionAdherence, setValue: setNutritionAdherence },
    ];
    return <div id="progress-checkin" className="space-y-4">
      <section className={wellnessSurface} aria-labelledby="wellness-scores-title">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">01 · Tu semana</p><h3 id="wellness-scores-title" className="mt-2 text-xl font-semibold">Tu valoración</h3></div>{latestCheckin && <span className="rounded-full border border-[#e1e7eb] px-3 py-1.5 text-xs font-semibold text-[#7550a4]">Última revisión: {dateLabel(latestCheckin.checked_in_at)}</span>}</div>
        <p className="mt-2 text-sm leading-6 text-[#647b82]">Elige una puntuación del 1 al 5 para cada aspecto.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">{scores.map(({ key, label, icon: Icon, value, setValue }) => <fieldset key={key} className="min-w-0 rounded-2xl border border-[#ece8f3] bg-[#fcfbfe] p-4">
          <legend className="sr-only">{label}</legend><p aria-hidden="true" className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-9 place-items-center rounded-xl bg-[#f1eafb] text-[#7550a4]"><Icon size={17} /></span>{label}</p>
          <div className="mt-4 grid grid-cols-5 gap-1.5">{scoreOptions.map((option) => <label key={option} className="min-w-0 cursor-pointer"><input type="radio" name={`wellness-${key}`} value={option} checked={value === option} onChange={() => { setValue(option); setMessage(null); }} className="peer sr-only" /><span className="flex min-h-11 items-center justify-center rounded-xl border border-[#e4e6ed] bg-white text-sm font-semibold text-[#526e75] peer-checked:border-[#7550a4] peer-checked:bg-[#f1eafb] peer-checked:text-[#60418a] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#7550a4]">{option}<span className="sr-only"> de 5</span></span></label>)}</div><p className="mt-2 text-xs text-[#526e75]">{key === "stress" || key === "soreness" ? amountLabel(Number(value)) : scoreLabel(Number(value))}</p>{(key === "stress" || key === "soreness") && <p className="mt-1 text-xs text-[#71858c]">1 = nada o muy poco · 5 = mucho</p>}
        </fieldset>)}</div>
      </section>
      <section className={wellnessSurface} aria-labelledby="wellness-adherence-title">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]">02 · Tu plan</p><h3 id="wellness-adherence-title" className="mt-2 text-xl font-semibold">¿Cómo te ha ido?</h3><p className="mt-2 text-sm leading-6 text-[#647b82]">Cuéntanos cómo has seguido el entrenamiento y la alimentación, sin juzgarte.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">{adherence.map(({ key, label, value, setValue }) => <fieldset key={key} className="min-w-0"><legend className="text-sm font-semibold">{label}</legend><div className="mt-2 grid gap-2">{adherenceOptions.map((option) => <label key={option.value} className="cursor-pointer"><input type="radio" name={`wellness-${key}`} value={option.value} checked={value === option.value} onChange={() => { setValue(option.value); setMessage(null); }} className="peer sr-only" /><span className="flex min-h-11 items-center rounded-xl border border-[#e1e7eb] px-3 text-sm text-[#526e75] peer-checked:border-[#7550a4] peer-checked:bg-[#f6f2fb] peer-checked:font-semibold peer-checked:text-[#60418a] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#7550a4]">{option.label}</span></label>)}</div></fieldset>)}</div>
        <label className="mt-5 block text-sm font-semibold">¿Hay algo más que quieras contar? <span className="font-normal text-[#71858c]">· Opcional</span><textarea value={notes} onChange={(event) => { setNotes(event.target.value); setMessage(null); }} maxLength={500} rows={3} placeholder="Por ejemplo, cambios de horarios o descanso..." className={`mt-2 w-full resize-y rounded-xl border border-[#e1e7eb] px-3 py-3 text-sm ${wellnessFocus}`} /></label><p className="mt-1 text-right text-xs text-[#71858c]">{notes.length}/500</p>
      </section>
      <PersonalizationStatus initialInjuries={activeInjuries} initialFoodRestrictions={activeFoodRestrictions} readOnly={disablePersonalizationSave} preview={preview} />
      <div className={wellnessSurface}>
        <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm font-semibold">Tu revisión</p><p className="mt-1 text-xs leading-5 text-[#71858c]">Si vuelves a guardar la revisión el mismo día, se actualiza.</p></div><button type="button" disabled={isSaving} onClick={submit} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[#7550a4] px-5 text-sm font-semibold text-white hover:bg-[#60418a] disabled:cursor-not-allowed disabled:opacity-50 ${wellnessFocus}`}>{isSaving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}{isSaving ? "Guardando..." : preview ? "Simular guardar revisión" : "Guardar revisión"}</button></div>
        {error && <p role="alert" className="mt-4 text-sm font-semibold text-[#9b4937]">{error}</p>}
        {message && <div role="status" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[#f1eafb] p-3 text-sm font-semibold text-[#60418a]"><p>{message}</p>{!preview && <Link href="/checkin" className={`rounded-full border border-[#7550a4] px-3 py-1.5 text-xs ${wellnessFocus}`}>Revisar cambios del plan</Link>}</div>}
      </div>
    </div>;
  }

  return (
    <section id={mode === "measurements" ? "progress-measurements" : "progress-checkin"} className="rounded-[1.5rem] border border-[#e1e7eb] bg-white p-5 shadow-[0_12px_36px_rgba(19,43,57,0.05)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#375dac]">{mode === "measurements" ? "Registro de medidas" : "Acompañamiento semanal"}</p>
          <h3 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">{mode === "measurements" ? "Actualiza tus medidas." : "Cuéntanos cómo estás, no solo cuánto pesas."}</h3>
          <p className="mt-2 text-sm leading-6 text-[#526e69]">{mode === "measurements" ? "Registra tu peso y las medidas que quieras seguir. Puedes actualizar también tu peso objetivo." : "Usaremos tu energía, descanso, adherencia y molestias para revisar el contexto. Guardar esta revisión no cambia todavía tu dieta ni tu rutina: primero revisaremos si hace falta ajustar algo."}</p>
        </div>
        {mode !== "measurements" && latestCheckin ? <span className="rounded-full border border-[#e1e7eb] bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#375dac]">Última revisión: {dateLabel(latestCheckin.checked_in_at)}</span> : null}
      </div>

      {mode !== "measurements" && <><div className="mt-6 grid gap-4 md:grid-cols-2">
        {[
          ["Energía", energyScore, setEnergyScore],
          ["Sueño", sleepScore, setSleepScore],
          ["Estrés", stressScore, setStressScore],
          ["Molestias musculares", sorenessScore, setSorenessScore],
        ].map(([label, value, setter]) => (
          <fieldset key={label as string} className="rounded-2xl border border-[#e1e7eb] bg-white p-4">
            <legend className="px-1 text-sm font-semibold text-[#172d32]">{label as string}</legend>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {scoreOptions.map((option) => <button key={option} type="button" onClick={() => (setter as (value: string) => void)(option)} className={`rounded-xl border px-2 py-2 text-sm font-semibold transition ${value === option ? "border-[#375dac] bg-[#edf2ff] text-[#274b90]" : "border-[#e1e7eb] bg-white text-[#526e69] hover:border-[#7198b3]"}`} aria-label={`${label as string}: ${option} de 5`}>{option}</button>)}
            </div>
            <p className="mt-2 text-xs text-[#526e69]">{scoreLabel(Number(value))}</p>
          </fieldset>
        ))}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {[["Entrenamiento", trainingAdherence, setTrainingAdherence], ["Nutrición", nutritionAdherence, setNutritionAdherence]].map(([label, value, setter]) => <fieldset key={label as string} className="rounded-2xl border border-[#e1e7eb] bg-white p-4"><legend className="px-1 text-sm font-semibold text-[#172d32]">¿Cómo has seguido tu {String(label).toLowerCase()}?</legend><div className="mt-3 grid gap-2 sm:grid-cols-3">{adherenceOptions.map((option) => <button key={option.value} type="button" onClick={() => (setter as (value: Adherence) => void)(option.value)} className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${value === option.value ? "border-[#375dac] bg-[#edf2ff] text-[#274b90]" : "border-[#e1e7eb] bg-white text-[#526e69] hover:border-[#7198b3]"}`}>{option.label}</button>)}</div></fieldset>)}
      </div>

      <PersonalizationStatus initialInjuries={activeInjuries} initialFoodRestrictions={activeFoodRestrictions} readOnly={disablePersonalizationSave} />
      </>}

      <div className="mt-4 rounded-2xl border border-[#e1e7eb] bg-white p-4">
        <div>
          <h4 className="text-sm font-semibold text-[#172d32]">Evolución rápida <span className="font-normal text-[#526e69]">· opcional</span></h4>
          <p className="mt-1 text-xs leading-5 text-[#526e69]">Hemos precargado tu último registro. Corrige solo lo que haya cambiado.</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
          <label className="text-xs text-[#526e69]">Peso (kg)<input value={weightInput} onChange={(event) => setWeightInput(event.target.value)} inputMode="decimal" placeholder="72,5" className="mt-1 w-full rounded-xl border border-[#e1e7eb] bg-white px-3 py-2 text-sm" /></label>
          <label className="text-xs text-[#526e69]">Objetivo<input value={targetWeightInput} onChange={(event) => setTargetWeightInput(event.target.value)} inputMode="decimal" placeholder="70" className="mt-1 w-full rounded-xl border border-[#e1e7eb] bg-white px-3 py-2 text-sm" /></label>
          <label className="text-xs text-[#526e69]">Cintura<input value={waistInput} onChange={(event) => setWaistInput(event.target.value)} inputMode="decimal" placeholder="cm" className="mt-1 w-full rounded-xl border border-[#e1e7eb] bg-white px-3 py-2 text-sm" /></label>
          <label className="text-xs text-[#526e69]">Pecho<input value={chestInput} onChange={(event) => setChestInput(event.target.value)} inputMode="decimal" placeholder="cm" className="mt-1 w-full rounded-xl border border-[#e1e7eb] bg-white px-3 py-2 text-sm" /></label>
          <label className="text-xs text-[#526e69]">Brazo<input value={armInput} onChange={(event) => setArmInput(event.target.value)} inputMode="decimal" placeholder="cm" className="mt-1 w-full rounded-xl border border-[#e1e7eb] bg-white px-3 py-2 text-sm" /></label>
          <label className="text-xs text-[#526e69]">Muslo<input value={thighInput} onChange={(event) => setThighInput(event.target.value)} inputMode="decimal" placeholder="cm" className="mt-1 w-full rounded-xl border border-[#e1e7eb] bg-white px-3 py-2 text-sm" /></label>
        </div>
        {latestMeasurement ? <>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#526e69]"><span>Último registro: {dateLabel(latestMeasurement.measuredAt)}</span>{previousMeasurement ? <span>Comparado con tu medición anterior</span> : <span>Añade otra medición para ver tu evolución</span>}</div>
          <div className="mt-4 border-t border-[#e1e7eb] pt-3"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#526e69]">Tu lectura actual</p><div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{measurementCards.map((card) => { const delta = card.value !== null && card.previous !== null ? card.value - card.previous : null; const feedback = feedbackFor(card.label, delta); return <div key={card.label} className={`rounded-2xl border p-3 ${card.label === "Peso" ? "border-[#cadceb] bg-[#eef5fb]" : "border-[#e1e7eb] bg-white"}`}><p className="text-xs text-[#526e69]">{card.label}</p><p className="mt-2 inline-flex rounded-lg bg-[#edf2ff] px-2.5 py-1 text-sm font-semibold text-[#375dac]">{card.value === null ? "Sin dato" : `Actual: ${formatValue(card.value)} ${card.unit}`}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${feedback.badge}`}>{feedback.label}</span><p className={`mt-2 flex items-center gap-1 text-xs font-semibold ${feedback.tone}`}>{feedback.icon === "stable" ? <span>•</span> : feedback.icon === "up" ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{delta === null ? "Sin comparación" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)} ${card.unit} vs anterior`}</p><p className="mt-2 text-[11px] text-[#526e69]">Última medición: {dateLabel(latestMeasurement.measuredAt)}</p></div>; })}</div></div>
        </> : <p className="mt-3 text-xs text-[#526e69]">Este será tu primer registro de evolución.</p>}
      </div>

      {mode !== "measurements" && <label className="mt-4 block text-sm text-[#526e69]">¿Hay algo más que debamos saber?<textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={2} placeholder="Cambios de horarios, viajes, cansancio..." className="mt-1 w-full resize-none rounded-xl border border-[#e1e7eb] bg-white px-3 py-2" /></label>}
      {error ? <p className="mt-4 text-sm font-semibold text-[#9b4937]">{error}</p> : null}
      {message ? <div className="mt-4 flex flex-wrap items-center gap-3 text-sm font-semibold text-[#17655f]"><p className="flex items-center gap-2"><Check size={16} />{message}</p>{mode !== "measurements" && <Link href="/checkin" className="rounded-full border border-[#375dac] px-3 py-1.5 text-xs text-[#375dac] hover:bg-[#e5f5f2]">Revisar cambios del plan</Link>}</div> : null}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-[#526e69]">{mode === "measurements" ? "La medición del mismo día se actualiza si vuelves a guardar." : "Tu revisión se guarda una vez al día y queda asociada solo a tu cuenta."}</p><button type="button" disabled={isSaving} onClick={submit} className="inline-flex items-center gap-2 rounded-full bg-[#375dac] px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{isSaving ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />} {isSaving ? "Guardando..." : mode === "measurements" ? "Guardar medidas" : "Guardar revisión"}</button></div>
    </section>
  );
}
