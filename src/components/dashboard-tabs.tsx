"use client";

import { Apple, ChartNoAxesCombined, Dumbbell, LayoutDashboard, LockKeyhole } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { TrainingManagementCard } from "@/components/training-management-card";
import { browserDashboardUsageEnvironment, trackDashboardSection, type DashboardUsageSegment } from "@/features/analytics/dashboard-usage";

type DashboardTabsProps = {
  overview: ReactNode;
  training: ReactNode;
  nutrition: ReactNode;
  progress: ReactNode;
  trainingStep?: ReactNode;
  reviewNotice?: ReactNode;
  nutritionNotice?: ReactNode;
  trainingManagement?: ReactNode;
  premiumAccess: boolean;
  trackUsage?: boolean;
  analyticsConsent?: boolean;
};

const tabs = [
  { id: "overview", label: "Resumen", icon: LayoutDashboard, color: "#163e49", light: "#edf4f5" },
  { id: "training", label: "Entrenamiento", icon: Dumbbell, color: "#08786f", light: "#e7f6f3" },
  { id: "nutrition", label: "Nutrición", icon: Apple, color: "#b6503c", light: "#fff1ed" },
  { id: "progress", label: "Progreso", icon: ChartNoAxesCombined, color: "#375dac", light: "#edf2ff" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function DashboardTabs({ overview, training, nutrition, progress, trainingStep, reviewNotice, nutritionNotice, trainingManagement, premiumAccess, trackUsage = false, analyticsConsent = false }: DashboardTabsProps) {
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TabId>(() => tabs.some((tab) => tab.id === requestedTab) ? requestedTab as TabId : "overview");
  const content = { overview, training, nutrition, progress };
  const sessionId = useRef<string | null>(null);
  const stopped = useRef(false);
  const viewSent = useRef(false);

  useEffect(() => {
    if (!analyticsConsent || viewSent.current) return;
    viewSent.current = true;
    void fetch("/api/analytics/dashboard-usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "view" }),
      keepalive: true,
    }).then((response) => {
      if (response.status === 401 || response.status === 403) stopped.current = true;
      else if (!response.ok) console.error("Unable to record dashboard view", response.status);
    }).catch((error: unknown) => console.error("Unable to record dashboard view", error));
  }, [analyticsConsent]);

  useEffect(() => {
    if (!trackUsage || stopped.current) return;
    sessionId.current ??= crypto.randomUUID();
    function send(segment: DashboardUsageSegment) {
      if (stopped.current) return;
      void fetch("/api/analytics/dashboard-usage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "segment", ...segment }),
        keepalive: true,
      }).then((response) => {
        if (response.status === 401 || response.status === 403 || response.status === 404) stopped.current = true;
        if (!response.ok && response.status !== 401 && response.status !== 403) console.error("Unable to record dashboard usage", response.status);
      }).catch((error: unknown) => console.error("Unable to record dashboard usage", error));
    }
    return trackDashboardSection(sessionId.current, activeTab, send, browserDashboardUsageEnvironment());
  }, [activeTab, trackUsage]);

  function selectTab(tabId: TabId) {
    setActiveTab(tabId);
  }

  return (
    <div className="mt-7">
      <nav className="grid grid-cols-2 gap-2 rounded-2xl border border-[#e0e7eb] bg-white p-1.5 shadow-[0_8px_24px_rgba(20,54,57,0.04)] sm:grid-cols-4" aria-label="Secciones del dashboard">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const premium = tab.id === "nutrition" || tab.id === "progress";
          return <button key={tab.id} type="button" aria-label={`${tab.label}${premium ? premiumAccess ? ", Premium" : ", Premium, bloqueado" : ""}`} aria-pressed={isActive} onClick={() => selectTab(tab.id)} className="flex min-h-12 flex-wrap items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition-colors hover:bg-[#f7f9fa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#08786f] sm:text-sm" style={{ backgroundColor: isActive ? tab.light : undefined, borderColor: isActive ? tab.color : "transparent", color: isActive ? tab.color : "#5b707b" }}><Icon size={17} style={{ color: tab.color }} aria-hidden="true" /><span>{tab.label}</span>{premium && <span className="inline-flex items-center gap-0.5 rounded-full bg-[#f2edf9] px-1.5 py-0.5 text-[9px] font-bold text-[#7550a4]">{!premiumAccess && <LockKeyhole size={10} aria-hidden="true" />}Premium</span>}</button>;
        })}
      </nav>
      {reviewNotice && <div className="mt-5">{reviewNotice}</div>}
      {activeTab === "training" && trainingStep && <div className="mt-5">{trainingStep}</div>}
      {activeTab === "training" && <div className="mt-5">{trainingManagement ?? <TrainingManagementCard />}</div>}
      {activeTab === "nutrition" && nutritionNotice && <div className="mt-5">{nutritionNotice}</div>}
      <div className="mt-7">{content[activeTab]}</div>
    </div>
  );
}
