import { ArrowLeft, FileText, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { Children, isValidElement, type ReactNode } from "react";

const legalLinks = [
  ["Privacidad", "/privacy"],
  ["Términos", "/terms"],
  ["Cookies", "/cookies"],
  ["Aviso legal", "/legal-notice"],
  ["Salud y seguridad", "/health-safety"],
] as const;

type LegalPageProps = {
  eyebrow: string;
  title: string;
  updatedAt?: string;
  children: ReactNode;
};

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

function sectionId(title: string) {
  return title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function LegalPage({ eyebrow, title, updatedAt = "12 de septiembre de 2026", children }: LegalPageProps) {
  const sections = Children.toArray(children).flatMap((child) =>
    isValidElement<{ title: string }>(child) && child.type === LegalSection
      ? [{ id: sectionId(child.props.title), title: child.props.title }]
      : [],
  );

  return (
    <main className="min-h-screen bg-[#f4f6f8] px-4 py-4 text-[#172f3b] sm:px-7 sm:py-7">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dce7e6] pb-5">
          <Link href="/" className={`flex items-center gap-3 rounded-xl ${focus}`} aria-label="Volver a Atempo Fit">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#163e49] text-[#a6eee0]"><Sparkles size={18} aria-hidden="true" /></span>
            <span><span className="block text-sm font-semibold sm:text-base">Atempo Fit</span><span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#607d79] sm:block">Tu espacio personal</span></span>
          </Link>
          <Link href="/register" className={`rounded-lg text-sm font-semibold text-[#08786f] hover:underline ${focus}`}>Crear cuenta</Link>
        </header>
        <div className="grid gap-7 py-9 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] lg:gap-10 lg:py-14">
          <aside className="min-w-0">
            <div className="lg:sticky lg:top-8">
              <Link href="/" className={`inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-[#526e75] hover:text-[#08786f] ${focus}`}><ArrowLeft size={16} aria-hidden="true" /> Volver a Atempo Fit</Link>
              <div className="mt-6 rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]"><FileText size={16} aria-hidden="true" /> En esta página</p>
                <nav className="mt-4 grid gap-1" aria-label="Contenido del documento">
                  {sections.map((section) => <a key={section.id} href={`#${section.id}`} className={`rounded-lg px-2 py-2 text-sm leading-5 text-[#526e75] hover:bg-[#f1f8f6] hover:text-[#08786f] ${focus}`}>{section.title}</a>)}
                </nav>
              </div>
            </div>
          </aside>
          <article className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#08786f]"><ShieldCheck size={17} aria-hidden="true" /> {eyebrow}</p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-[-0.06em] sm:text-5xl">{title}</h1>
            <p className="mt-4 text-xs font-medium text-[#71858c]">Última actualización: {updatedAt}</p>
            <div className="mt-7 space-y-3">{children}</div>
          </article>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-3 border-t border-[#dce7e6] py-6 text-sm text-[#526e75]" aria-label="Documentos legales">
          {legalLinks.map(([label, href]) => <Link key={href} href={href} className={`rounded-md hover:text-[#08786f] ${focus}`}>{label}</Link>)}
        </nav>
        <p className="pb-6 text-xs leading-5 text-[#71858c]">Los textos deben revisarse y completarse con la identidad jurídica y los datos de contacto del responsable antes de publicar.</p>
      </div>
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return <section id={sectionId(title)} className="scroll-mt-6 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-7"><h2 className="text-xl font-semibold tracking-tight">{title}</h2><div className="mt-4 space-y-3 text-sm leading-7 text-[#526e75]">{children}</div></section>;
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5">{children}</ul>;
}
