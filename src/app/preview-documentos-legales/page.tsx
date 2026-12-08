import { ArrowLeft, ArrowUpRight, FileText, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

const sections = [
  { id: "responsable", title: "Responsable del tratamiento" },
  { id: "datos", title: "Qué datos tratamos" },
  { id: "uso", title: "Para qué los usamos" },
  { id: "derechos", title: "Tus derechos" },
] as const;

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

export default function LegalDocumentsPreview() {
  if (process.env.NODE_ENV !== "development") notFound();

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
    <div className="mx-auto max-w-6xl">
      <div className="rounded-2xl border border-[#f1dfbf] bg-[#fff8ed] px-4 py-3 text-sm leading-6 text-[#765b31]">
        <strong>Muestra local de diseño.</strong> Contiene solo algunos fragmentos de la política actual; no es un documento legal completo.
      </div>
      <header className="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#dce7e6] pb-5">
        <Link href="/" className={`flex items-center gap-3 rounded-xl ${focus}`} aria-label="Volver a Atempo Fit">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span>
          <span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Tu espacio personal</span></span>
        </Link>
        <Link href="/privacy" className={`inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-[#08786f] hover:underline ${focus}`}>Ver documento completo <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </header>

      <div className="grid gap-7 py-9 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] lg:gap-10 lg:py-14">
        <aside className="min-w-0">
          <div className="lg:sticky lg:top-8">
            <Link href="/" className={`inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-[#526e75] hover:text-[#08786f] ${focus}`}><ArrowLeft size={16} aria-hidden="true" /> Volver a Atempo Fit</Link>
            <div className="mt-6 rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]"><FileText size={16} aria-hidden="true" /> En esta página</p>
              <nav className="mt-4 grid gap-1" aria-label="Contenido de la muestra">
                {sections.map((section, index) => <a key={section.id} href={`#${section.id}`} className={`rounded-lg px-2 py-2 text-sm leading-5 text-[#526e75] hover:bg-[#f1f8f6] hover:text-[#08786f] ${focus}`}><span aria-hidden="true" className="mr-2 text-xs text-[#8ba0a2]">{String(index + 1).padStart(2, "0")}</span>{section.title}</a>)}
              </nav>
            </div>
          </div>
        </aside>

        <article className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]"><ShieldCheck size={17} aria-hidden="true" /> Transparencia</div>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-[-0.06em] sm:text-5xl">Política de privacidad</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-[#647b82] sm:text-base">Información sobre el tratamiento de datos personales en Atempo Fit.</p>
          <p className="mt-4 text-xs font-medium text-[#71858c]">Última actualización: 12 de septiembre de 2026</p>

          <div className="mt-7 space-y-3">
            <section id="responsable" className="scroll-mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">01 · Responsable</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Responsable del tratamiento</h2>
              <div className="mt-4 space-y-2 text-sm leading-7 text-[#526e75]">
                <p><strong className="text-[#172f3b]">Responsable:</strong> [NOMBRE O RAZÓN SOCIAL PENDIENTE DE COMPLETAR]</p>
                <p><strong className="text-[#172f3b]">NIF/CIF:</strong> [PENDIENTE] · <strong className="text-[#172f3b]">Domicilio:</strong> [PENDIENTE]</p>
                <p><strong className="text-[#172f3b]">Contacto de privacidad:</strong> [EMAIL LEGAL PENDIENTE]</p>
              </div>
              <p className="mt-5 rounded-xl border border-[#f1dfbf] bg-[#fff8ed] px-4 py-3 text-sm leading-6 text-[#765b31]">Estos datos deben completarse antes de publicar Atempo Fit.</p>
            </section>
            <section id="datos" className="scroll-mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">02 · Información</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Qué datos tratamos</h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-[#526e75]">
                <li>Datos de cuenta: nombre, email y credenciales gestionadas por nuestro proveedor de autenticación.</li>
                <li>Datos de entrenamiento, progreso, nutrición, alergias e intolerancias.</li>
                <li>Consentimientos, solicitudes de derechos, registros técnicos y eventos de uso.</li>
              </ul>
            </section>
            <section id="uso" className="scroll-mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">03 · Finalidad</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Para qué los usamos</h2>
              <p className="mt-4 text-sm leading-7 text-[#526e75]">Medir y mejorar el servicio con analítica no esencial únicamente cuando exista consentimiento.</p>
              <p className="mt-3 text-sm leading-7 text-[#526e75]">Si se activan las mediciones de uso, registrarán el tiempo visible de la web y de los apartados del dashboard junto con identificadores de sesión o apertura y la cuenta, para obtener estadísticas agregadas. No registran el contenido de los planes ni las URL visitadas.</p>
            </section>
            <section id="derechos" className="scroll-mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">04 · Derechos</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Tus derechos</h2>
              <p className="mt-4 text-sm leading-7 text-[#526e75]">Puedes solicitar acceso, rectificación, supresión, portabilidad, limitación u oposición escribiendo al contacto de privacidad. Desde tu cuenta puedes exportar tus datos, retirar consentimientos y eliminar la cuenta. Responderemos dentro de los plazos legales aplicables.</p>
            </section>
          </div>
          <p className="mt-5 text-sm leading-6 text-[#71858c]">La muestra omite apartados del documento. Los textos y datos del responsable requieren revisión antes de publicar.</p>
        </article>
      </div>
    </div>
  </main>;
}
