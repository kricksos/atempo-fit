"use client";

import { Check } from "lucide-react";

import { questionnaireFocus } from "@/components/questionnaire-workspace";
import type { FiveDayDistribution, FourDayDistribution, SixDayDistribution, WorkoutDistribution } from "@/lib/workout-distribution";

type Choice<T extends string> = { value: T; title: string; description: string; days: string[]; recommended?: boolean };
const threeDayChoices: Choice<WorkoutDistribution>[] = [
  { value: "full_body", title: "Cuerpo completo", description: "Trabaja piernas y torso en cada sesión. Una base equilibrada para tus 3 días.", days: ["Cuerpo completo", "Cuerpo completo", "Cuerpo completo"], recommended: true },
  { value: "torso_leg_torso", title: "Torso · Pierna · Torso", description: "Dedica dos sesiones al torso y concentra el trabajo de piernas en una.", days: ["Torso", "Pierna", "Torso"] },
];
const fourDayChoices: Choice<FourDayDistribution>[] = [
  { value: "full_body", title: "Cuerpo completo", description: "Trabaja piernas y torso en cada sesión, repartiendo el trabajo en 4 días.", days: ["Cuerpo completo", "Cuerpo completo", "Cuerpo completo", "Cuerpo completo"] },
  { value: "muscle_groups", title: "Por grupos musculares", description: "Pecho, espalda y piernas en días separados, con un cuarto día de hombros y prioridades.", days: ["Pecho y tríceps", "Espalda y bíceps", "Piernas", "Hombros y prioridades"], recommended: true },
];
const fiveDayChoices: Choice<FiveDayDistribution>[] = [
  { value: "muscle_groups", title: "Por grupos musculares", description: "Pecho, espalda y hombros en sesiones separadas, con dos días de piernas y atención a tus prioridades.", days: ["Pecho y tríceps", "Piernas A", "Espalda y bíceps", "Hombros y prioridades", "Piernas B"] },
  { value: "upper_lower_push_pull", title: "Torso · Piernas · Empuje · Tracción", description: "Reparte el torso en tres sesiones y combina dos días de piernas con distinto énfasis.", days: ["Torso", "Piernas A", "Empuje", "Tracción", "Piernas B"] },
];
const sixDayChoices: Choice<SixDayDistribution>[] = [
  { value: "muscle_groups", title: "Por grupos musculares", description: "Separa pecho, espalda y hombros, con una sesión de torso y dos de piernas.", days: ["Pecho y tríceps", "Piernas A", "Torso y brazos", "Hombros y core", "Espalda y bíceps", "Piernas B"] },
  { value: "push_pull_legs", title: "Empuje · Tracción · Piernas", description: "Repite los tres tipos de sesión, con distinto énfasis en los dos días de piernas.", days: ["Empuje A", "Tracción A", "Piernas A", "Empuje B", "Tracción B", "Piernas B"], recommended: true },
];

function ChoiceCards<T extends string>({ value, onChange, choices, priorities }: { value: T | null; onChange: (value: T) => void; choices: Choice<T>[]; priorities: string[] }) {
  return <div className="mt-6 grid gap-3" role="group" aria-label="Distribución de entrenamiento">
    {choices.map((choice) => {
      const selected = choice.value === value;
      const fourDayMuscleGroups = choice.value === "muscle_groups" && choice.days.length === 4;
      const selectedPriorities = [...new Set(["Hombros", ...priorities])];
      const displayedDays = fourDayMuscleGroups
        ? [...choice.days.slice(0, 3), priorities.length ? selectedPriorities.join(" + ") : "Hombros y brazos"]
        : choice.days;
      const description = fourDayMuscleGroups
        ? priorities.length
          ? `Pecho, espalda y piernas en días separados. Día 4: foco en ${selectedPriorities.join(", ")}.`
          : "Pecho, espalda y piernas en días separados. Día 4: hombros y brazos."
        : choice.description;
      return <button key={choice.value} type="button" aria-pressed={selected} onClick={() => onChange(choice.value)} className={`rounded-2xl border p-4 text-left ${selected ? "border-[#08786f] bg-[#eef9f6] text-[#173b44]" : "border-[#e1e9eb] bg-white text-[#31505a] hover:border-[#9dc9bf]"} ${questionnaireFocus}`}>
        <span className="flex items-start gap-3">
          <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border ${selected ? "border-[#08786f] bg-[#08786f] text-white" : "border-[#cbdcda]"}`}>{selected && <Check size={15} aria-hidden="true" />}</span>
          <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold">{choice.title}</span>{choice.recommended && <span className="rounded-full bg-[#d7f0e5] px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#08786f]">Recomendada</span>}</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">{description}</span></span>
        </span>
        <span className={`mt-4 grid gap-2 ${displayedDays.length === 6 ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" : displayedDays.length === 5 ? "grid-cols-2 sm:grid-cols-5" : displayedDays.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`} aria-hidden="true">{displayedDays.map((day, index) => <span key={index} className="rounded-xl border border-[#e0ece9] bg-white px-2 py-2"><span className="block text-[10px] font-semibold uppercase tracking-wide text-[#819692]">Día {index + 1}</span><span className="mt-1 block text-xs font-semibold">{day}</span></span>)}</span>
      </button>;
    })}
  </div>;
}

export function WorkoutDistributionSelector(props:
  | { days: 3; value: WorkoutDistribution; onChange: (value: WorkoutDistribution) => void; priorities?: string[] }
  | { days: 4; value: FourDayDistribution | null; onChange: (value: FourDayDistribution) => void; priorities?: string[] }
  | { days: 5; value: FiveDayDistribution | null; onChange: (value: FiveDayDistribution) => void; priorities?: string[] }
  | { days: 6; value: SixDayDistribution | null; onChange: (value: SixDayDistribution) => void; priorities?: string[] }
) {
  return props.days === 3
    ? <ChoiceCards value={props.value} onChange={props.onChange} choices={threeDayChoices} priorities={props.priorities ?? []} />
    : props.days === 4
      ? <ChoiceCards value={props.value} onChange={props.onChange} choices={fourDayChoices} priorities={props.priorities ?? []} />
      : props.days === 5
        ? <ChoiceCards value={props.value} onChange={props.onChange} choices={fiveDayChoices} priorities={props.priorities ?? []} />
        : <ChoiceCards value={props.value} onChange={props.onChange} choices={sixDayChoices} priorities={props.priorities ?? []} />;
}
