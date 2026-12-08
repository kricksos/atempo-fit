"use client";

import { Eye, EyeOff, LockKeyhole, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

export const accessFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
export const accessField = `mt-2 min-h-12 w-full rounded-xl border border-[#dce6e8] bg-white px-4 text-sm text-[#173b44] outline-none focus:border-[#08786f] ${accessFocus}`;
export const accessPrimary = `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] disabled:opacity-50 ${accessFocus}`;
export const accessTextLink = `font-semibold text-[#08786f] underline-offset-4 hover:underline ${accessFocus}`;

type AccessLayoutProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  note?: ReactNode;
};

export function AccessLayout({ eyebrow, title, description, children, footer, note }: AccessLayoutProps) {
  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      {note}
      <header className={`${note ? "mt-5 " : ""}flex items-center gap-3 border-b border-[#dce7e6] pb-5`}>
        <Link href="/" className={`flex items-center gap-3 rounded-xl ${accessFocus}`} aria-label="Volver a Atempo Fit">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span>
          <span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Tu espacio personal</span></span>
        </Link>
      </header>
      <section className="grid items-center gap-7 py-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16 lg:py-16">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#08786f]">{eyebrow}</p>
          <h1 className="mt-3 max-w-lg text-4xl font-semibold leading-[1.05] tracking-[-0.06em] sm:text-6xl">{title}</h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-[#647b82] sm:text-base">{description}</p>
          <div className="mt-6 hidden max-w-md rounded-2xl border border-[#d8e9e4] bg-[#eef8f5] p-4 text-sm leading-6 text-[#526e75] lg:flex lg:items-start lg:gap-3"><LockKeyhole size={19} className="mt-0.5 shrink-0 text-[#08786f]" aria-hidden="true" /><p>Tu entrenamiento, nutrición y progreso, en un mismo lugar.</p></div>
        </div>
        <div className="min-w-0 rounded-[1.75rem] border border-[#e1e9eb] bg-white p-5 shadow-[0_18px_50px_rgba(19,43,57,0.06)] sm:p-8">{children}</div>
      </section>
      {footer}
    </div>
  </main>;
}

export function AccessPasswordField({ value, onChange, newPassword = false, minLength, id = "access-password", label = "Contraseña" }: { value: string; onChange: (value: string) => void; newPassword?: boolean; minLength?: number; id?: string; label?: string }) {
  const [visible, setVisible] = useState(false);
  return <div>
    <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
    <span className="relative block">
      <input id={id} required minLength={minLength} type={visible ? "text" : "password"} autoComplete={newPassword ? "new-password" : "current-password"} value={value} onChange={(event) => onChange(event.target.value)} placeholder={newPassword ? "Mínimo 8 caracteres" : "Tu contraseña"} className={`${accessField} pr-14`} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={`${visible ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`} className={`absolute bottom-1 right-1 grid size-10 place-items-center rounded-lg text-[#647b82] ${accessFocus}`}>{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
    </span>
  </div>;
}
