"use client";

import { Check } from "lucide-react";

import { homeEquipmentOptions } from "@/lib/exercise-equipment";
import { QuestionnaireOption } from "@/components/questionnaire-workspace";

type EquipmentSelectorProps = {
  selected: string[];
  onSelect: (label: string) => void;
  variant?: "default" | "questionnaire";
};

export function EquipmentSelector({ selected, onSelect, variant = "default" }: EquipmentSelectorProps) {
  const options = ["Sin material", ...homeEquipmentOptions.map((option) => option.label)];

  function optionButton(label: string) {
    const active = selected.includes(label);
    if (variant === "questionnaire") return <QuestionnaireOption key={label} label={label} selected={active} onSelect={() => onSelect(label)} />;
    return <button type="button" key={label} aria-pressed={active} onClick={() => onSelect(label)} className={`flex min-h-16 items-center justify-between gap-4 rounded-2xl border px-5 py-4 text-left transition ${active ? "border-[#72873f] bg-[#e7f5b4]" : "border-[#d3dbcf] bg-[#f8f7f1] hover:border-[#9aaa89]"}`}><span className="font-medium">{label}</span>{active && <Check size={19} className="shrink-0 text-[#60703d]" />}</button>;
  }

  return <><p className="mt-6 max-w-2xl text-sm leading-6 text-[#647b82]"><strong>Recomendado para casa:</strong> mancuernas ajustables y un banco ajustable en inclinación. No son obligatorios: selecciona solo el material que ya tienes. «Sin material» incluye botellas o garrafas de agua.</p><div className={variant === "questionnaire" ? "mt-6 grid gap-2 sm:grid-cols-2" : "mt-10 grid max-w-2xl gap-3 sm:grid-cols-2"}>{options.map(optionButton)}</div>{selected.includes("Mochila resistente con carga") && <p className="mt-3 max-w-2xl text-sm leading-6 text-[#68736b]">Utiliza una mochila resistente con asas firmes y una carga bien asegurada. Empieza con poco peso.</p>}{(selected.includes("Sin material") || selected.includes("Botellas o garrafas de agua")) && <p className="mt-3 max-w-2xl text-sm leading-6 text-[#68736b]">Usa recipientes resistentes, bien cerrados y con agarre firme. Elige un peso que puedas controlar.</p>}</>;
}
