import { ShieldCheck } from "lucide-react";

import { AdminPlanning, type AdminPlanningUser } from "@/components/admin-planning";

const users: AdminPlanningUser[] = [
  { id: "1", name: "Alex Martín", email: "alex@example.test", goal: "Ganancia muscular", workout: true, nutrition: true },
  { id: "2", name: "Carmen Ruiz", email: "carmen@example.test", goal: "Pérdida de grasa", workout: true, nutrition: false },
  { id: "3", name: "Dani López", email: "dani@example.test", goal: "Mantener peso", workout: false, nutrition: true },
  { id: "4", name: "Mar García", email: "mar@example.test", goal: "Recomposición corporal", workout: false, nutrition: false },
];

export function AdminPlanningPreview() {
  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7"><div className="mx-auto max-w-6xl"><div className="rounded-2xl border border-[#f1dfbf] bg-[#fff8ed] px-4 py-3 text-sm leading-6 text-[#765b31]"><strong>Muestra local de diseño.</strong> Personas y planes ficticios; no consulta ni modifica datos reales.</div><header className="mt-5 flex items-center gap-3 border-b border-[#dce7e6] pb-5"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><ShieldCheck size={18} aria-hidden="true" /></span><span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79]">Administración · muestra</span></span></header><AdminPlanning users={users} /></div></main>;
}
