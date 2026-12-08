"use client";

import { useEffect, useRef, useState } from "react";

import { AnalyticsPanel } from "@/components/admin-analytics";
import { buildAdminAnalytics } from "@/features/admin/analytics";
import { browserDashboardUsageEnvironment, trackDashboardSection, type DashboardSection, type DashboardUsageSegment } from "@/features/analytics/dashboard-usage";

type PreviewEvent = {
  user_id: string;
  event_name: string;
  created_at: string;
  metadata?: { session_id: string; section: DashboardSection; duration_ms: number };
};

const userId = "usuario-simulado";
const sections: { id: DashboardSection; label: string }[] = [
  { id: "overview", label: "Resumen" },
  { id: "training", label: "Entrenamiento" },
  { id: "nutrition", label: "Nutrición" },
  { id: "progress", label: "Progreso" },
];

export function UsagePreview() {
  const [active, setActive] = useState(false);
  const [section, setSection] = useState<DashboardSection>("overview");
  const [events, setEvents] = useState<PreviewEvent[]>([]);
  const [now, setNow] = useState(0);
  const sessionId = useRef<string | null>(null);

  useEffect(() => {
    if (!active || !sessionId.current) return;
    function record(segment: DashboardUsageSegment) {
      const timestamp = Date.now();
      setEvents((current) => [...current, {
        user_id: userId,
        event_name: "dashboard_usage_segment",
        created_at: new Date(timestamp).toISOString(),
        metadata: { session_id: segment.sessionId, section: segment.section, duration_ms: segment.durationMs },
      }]);
      setNow(timestamp);
    }
    return trackDashboardSection(sessionId.current, section, record, browserDashboardUsageEnvironment());
  }, [active, section]);

  function start() {
    const timestamp = Date.now();
    sessionId.current = crypto.randomUUID();
    setEvents((current) => [...current, { user_id: userId, event_name: "dashboard_viewed", created_at: new Date(timestamp).toISOString() }]);
    setNow(timestamp);
    setActive(true);
  }

  const analytics = buildAdminAnalytics(events, [{ user_id: userId, accepted: active }], now, true);

  return <main className="min-h-screen bg-[#f4f6f8] px-4 py-6 text-[#172f3b] sm:px-7">
    <div className="mx-auto max-w-6xl">
      <div role="note" className="rounded-2xl border border-[#d4e4e6] bg-white px-4 py-3 text-sm leading-6 text-[#526e75]"><strong className="text-[#173b44]">Simulación local.</strong> Usa un usuario ficticio y el mismo medidor y cálculos del panel. No consulta ni modifica la base de datos. Los datos se borran al recargar o cerrar esta página.</div>
      <section className="mt-5 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5" aria-labelledby="preview-usage-title">
        <h1 id="preview-usage-title" className="text-xl font-semibold">Prueba el tiempo por apartado</h1>
        <p className="mt-2 text-sm leading-6 text-[#647b82]">Inicia la simulación, espera unos segundos y cambia de apartado: el tiempo registrado aparecerá abajo. Al detenerla se simula la retirada del consentimiento y sus datos dejan de mostrarse.</p>
        <button type="button" onClick={active ? () => setActive(false) : start} className="mt-4 min-h-11 rounded-full bg-[#173b44] px-5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]">{active ? "Detener y retirar consentimiento" : "Iniciar simulación con consentimiento"}</button>
        <nav className="mt-4 flex flex-wrap gap-2" aria-label="Apartados simulados">
          {sections.map((item) => <button key={item.id} type="button" disabled={!active} aria-pressed={section === item.id} onClick={() => setSection(item.id)} className={`min-h-11 rounded-full border px-4 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac] ${section === item.id ? "border-[#08786f] bg-[#e7f6f3] text-[#08786f]" : "border-[#e1e9eb] text-[#526e75]"}`}>{item.label}</button>)}
        </nav>
        <p role="status" className="mt-3 text-xs leading-5 text-[#71858c]">{active ? "Medición simulada activa mientras esta página está visible." : "Medición simulada detenida; no se muestran datos del usuario ficticio."}</p>
      </section>
      <div className="mt-8"><AnalyticsPanel analytics={analytics} accounts={{ total: 1, registrations: { 7: 1, 30: 1 } }} /></div>
    </div>
  </main>;
}
