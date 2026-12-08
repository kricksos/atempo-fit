import { ArrowRight, LockKeyhole, Sparkles } from "lucide-react";
import Link from "next/link";

export function PremiumLock({ section }: { section: "nutricion" | "progreso" }) {
  const nutrition = section === "nutricion";
  return <section className="relative overflow-hidden rounded-[1.75rem] border border-[#dce7e7] bg-[#f7faf9] p-5 sm:p-8">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-2 gap-3 p-5 opacity-60 blur-[4px] sm:p-8">
      <div className="rounded-3xl bg-[#dcefe9]" /><div className="rounded-3xl bg-[#e6ecfa]" />
      <div className="rounded-3xl bg-[#f9eae5]" /><div className="rounded-3xl bg-[#ece5f7]" />
    </div>
    <div className="relative mx-auto max-w-md rounded-[1.5rem] border border-[#d6e8e3] bg-white p-6 text-center shadow-[0_20px_60px_rgba(23,59,68,0.16)] sm:p-8">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#e7f6f3] text-[#08786f]"><LockKeyhole size={22} aria-hidden="true" /></span>
      <p className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#08786f]"><Sparkles size={14} aria-hidden="true" /> Función Premium</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">Desbloquea {nutrition ? "Nutrición" : "Progreso"}</h2>
      <p className="mt-3 text-sm leading-6 text-[#647b82]">{nutrition ? "Accede a tu dieta, tus comidas y sus opciones de gestión." : "Consulta tus medidas, bienestar y evolución de entrenamiento."}</p>
      <Link href="/account" className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white hover:bg-[#24535a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08786f]">Ver planes de pago <ArrowRight size={16} aria-hidden="true" /></Link>
      <p className="mt-4 text-xs leading-5 text-[#71858c]">Tus datos se conservan. Puedes descargarlos desde la sección de privacidad de tu cuenta.</p>
    </div>
  </section>;
}
