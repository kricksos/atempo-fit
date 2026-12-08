"use client";

import { useEffect } from "react";

export default function DashboardError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error("No se pudo cargar el panel", error);
  }, [error]);

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-8 text-[#172f3b]">
    <section role="alert" className="mx-auto max-w-2xl rounded-[1.75rem] border border-[#e9dedb] bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">No hemos podido cargar tu panel</h1>
      <p className="mt-3 text-sm leading-6 text-[#526e75]">No podemos comprobar tus datos en este momento. Inténtalo de nuevo.</p>
      <button type="button" onClick={retry} className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#b6503c] px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b6503c]">Volver a intentar</button>
    </section>
  </main>;
}
