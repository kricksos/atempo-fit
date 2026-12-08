"use client";

import { jsPDF } from "jspdf";
import { Activity, ArrowRight, BarChart3, ChevronRight, CreditCard, Download, Dumbbell, Gift, LayoutDashboard, LoaderCircle, Save, Search, SlidersHorizontal, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";

import { AdminPlanActions } from "@/components/admin-plan-actions";
import { AdminAccountActions } from "@/components/admin-account-actions";
import { AdminRestrictionsForm } from "@/components/admin-restrictions-form";
import { AdminUserForm } from "@/components/admin-user-form";
import { AnalyticsPanel } from "@/components/admin-analytics";
import type { AnalyticsSummary } from "@/features/admin/analytics";
import type { AdminOverview } from "@/features/admin/overview";
import { normalizeSubscriptionPlan, subscriptionLabel } from "@/features/subscription/plans";

type UserRow = {
  id: string;
  email?: string;
  blocked: boolean;
  protectedAccount: boolean;
  accountControlsAllowed: boolean;
  name: string;
  goal: string;
  diet: string;
  targetWeight: number | null;
  plan?: "free" | "monthly" | "quarterly" | "annual" | "starter" | "pro" | "elite";
  status?: "pending" | "active" | "paused" | "cancelled";
  startedAt: string | null;
  renewsAt: string | null;
  autoRenew: boolean;
  gift: { id: string; status: string; starts_at: string; ends_at: string; months: number } | null;
  complete: boolean;
  createdAt: string;
  lastAccess: string;
};
type Props = { overview: AdminOverview; users: UserRow[]; giftsEnabled: boolean; accountControlsEnabled: boolean };

function formatSubscriptionDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "Sin renovación";
}

const tabs = [
  { id: "overview", label: "Vista general", icon: LayoutDashboard },
  { id: "users", label: "Usuarios", icon: Users },
  { id: "plans", label: "Suscripciones", icon: CreditCard },
  { id: "analytics", label: "Analítica", icon: BarChart3 },
] as const;
type TabId = (typeof tabs)[number]["id"];

export function AdminWorkspace({ overview, users, analytics, giftsEnabled, accountControlsEnabled }: Props & { analytics: AnalyticsSummary }) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const content =
    activeTab === "overview" ? <OverviewPanel overview={overview} users={users} onNavigate={setActiveTab} /> : activeTab === "users" ? <UsersPanel users={users} accountControlsEnabled={accountControlsEnabled} /> : activeTab === "plans" ? <SubscriptionPanel users={users} giftsEnabled={giftsEnabled} /> : <AnalyticsPanel analytics={analytics} accounts={{ total: users.length, registrations: overview.registrations }} />;

  return (
    <div>
      <nav
        className="mt-8 grid grid-cols-2 gap-1 rounded-2xl border border-[#dce8e7] bg-white p-1 sm:grid-cols-4"
        aria-label="Secciones de administración"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac] sm:text-sm ${
                activeTab === tab.id ? "bg-[#173b44] text-white shadow-sm" : "text-[#526e75] hover:bg-[#f1f8f6]"
              }`}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="mt-7">{content}</div>
    </div>
  );
}

function OverviewPanel({ overview, users, onNavigate }: { overview: AdminOverview; users: UserRow[]; onNavigate: (tab: TabId) => void }) {
  const [period, setPeriod] = useState<7 | 30>(7);
  const metrics = [
    { title: "Nuevos registros", value: overview.registrations[period], detail: `Últimos ${period} días`, icon: Users, tone: "bg-[#e7f6f3] text-[#08786f]" },
    { title: "Entrenamientos completados", value: overview.sessions[period], detail: `Últimos ${period} días`, icon: Dumbbell, tone: "bg-[#edf2ff] text-[#466dc0]" },
    { title: "Planes de pago con acceso", value: overview.paidAccess, detail: "Estado del perfil · incluye planes manuales y pruebas", icon: CreditCard, tone: "bg-[#fff3e8] text-[#aa6b2a]" },
    { title: "Usuarios con ambos planes", value: overview.bothPlans, detail: "Entrenamiento y nutrición activos", icon: Activity, tone: "bg-[#f1eef9] text-[#7550a4]" },
  ];
  const areas = [
    { id: "users", title: "Usuarios", text: "Busca perfiles y revisa sus datos.", icon: Users },
    { id: "plans", title: "Suscripciones", text: "Consulta planes y estados.", icon: CreditCard },
    { id: "analytics", title: "Analítica", text: "Explora los eventos disponibles.", icon: BarChart3 },
  ] as const;
  const recentUsers = overview.recentUserIds.flatMap((id) => {
    const user = users.find((item) => item.id === id);
    return user ? [user] : [];
  });
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

  return <div>
    <section aria-labelledby="admin-summary-title">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Vista general</p><h2 id="admin-summary-title" className="mt-2 text-2xl font-semibold tracking-tight">Tu actividad de un vistazo</h2><p className="mt-2 text-sm leading-6 text-[#647b82]">Los registros y entrenamientos cambian con el periodo; los otros indicadores muestran el estado actual.</p></div><div role="group" aria-label="Periodo" className="flex gap-2 rounded-full border border-[#e1e9eb] bg-white p-1">{([7, 30] as const).map((value) => <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)} className={`min-h-10 rounded-full px-4 text-xs font-semibold ${period === value ? "bg-[#173b44] text-white" : "text-[#526e75] hover:bg-[#f1f8f6]"} ${focus}`}>{value} días</button>)}</div></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ title, value, detail, icon: Icon, tone }) => <article key={title} className="min-w-0 rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5"><span className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span><p className="mt-4 text-sm text-[#647b82]">{title}</p><p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">{detail}</p></article>)}</div>
    </section>
    <div className="mt-7 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
      <section className="min-w-0 rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="admin-users-title">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Personas</p><h2 id="admin-users-title" className="mt-2 text-xl font-semibold">Usuarios recientes</h2><p className="mt-1 text-sm leading-6 text-[#71858c]">Las últimas cuentas registradas.</p>
        <div className="mt-5 space-y-2">{recentUsers.length ? recentUsers.map((user) => <article key={user.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#edf2f1] p-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-sm font-bold text-[#08786f]">{user.name[0]}</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{user.name}</h3><p className="mt-1 text-xs text-[#71858c]">Alta: {user.createdAt} · {subscriptionLabel(normalizeSubscriptionPlan(user.plan))}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.complete ? "bg-[#eef8f5] text-[#08786f]" : "bg-[#fff5e9] text-[#98632e]"}`}>Plan {user.complete ? "completo" : "pendiente"}</span></article>) : <p className="text-sm text-[#71858c]">Todavía no hay usuarios registrados.</p>}</div>
      </section>
      <section className="rounded-[1.5rem] border border-[#e1e9eb] bg-white p-5 sm:p-6" aria-labelledby="admin-areas-title">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Accesos rápidos</p><h2 id="admin-areas-title" className="mt-2 text-xl font-semibold">¿Qué quieres revisar?</h2>
        <div className="mt-4 space-y-2">{areas.map(({ id, title, text, icon: Icon }) => <button key={id} type="button" onClick={() => onNavigate(id)} className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border border-[#edf2f1] p-3 text-left hover:bg-[#f7faf9] ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1f8f6] text-[#08786f]"><Icon size={18} aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{title}</span><span className="mt-1 block text-xs leading-5 text-[#71858c]">{text}</span></span><ArrowRight size={16} className="text-[#91a5a9]" aria-hidden="true" /></button>)}</div>
      </section>
    </div>
  </div>;
}

function UsersPanel({ users, accountControlsEnabled }: { users: UserRow[]; accountControlsEnabled: boolean }) {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<Set<string>>(new Set());
  const [goalFilter, setGoalFilter] = useState<Set<string>>(new Set());
  const [accountNotice, setAccountNotice] = useState<{ error: boolean; text: string } | null>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedUserId) detailsRef.current?.scrollIntoView({ block: "start" });
  }, [selectedUserId]);

  // Obtener objetivos únicos
  const uniqueGoals = Array.from(new Set(users.map((u) => u.goal).filter((g) => g !== "Pendiente"))).sort();
  const subscriptionLabel = (plan: UserRow["plan"]) => plan === "monthly" || plan === "starter" ? "Mensual" : plan === "quarterly" || plan === "pro" ? "Cada 3 meses" : plan === "annual" || plan === "elite" ? "Anual" : "Free";

  const filteredUsers = users.filter((user) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      user.name.toLowerCase().includes(term) ||
      (user.email?.toLowerCase().includes(term)) ||
      user.goal.toLowerCase().includes(term);

    const matchesStatus = statusFilter.size === 0 || statusFilter.has(user.complete ? "Completo" : "Pendiente");

    const matchesGoal = goalFilter.size === 0 || goalFilter.has(user.goal);

    return matchesSearch && matchesStatus && matchesGoal;
  });

  const selectedUser = users.find((user) => user.id === selectedUserId) ?? null;

  const toggleStatusFilter = (status: string) => {
    const newSet = new Set(statusFilter);
    if (newSet.has(status)) {
      newSet.delete(status);
    } else {
      newSet.add(status);
    }
    setStatusFilter(newSet);
  };

  const toggleGoalFilter = (goal: string) => {
    const newSet = new Set(goalFilter);
    if (newSet.has(goal)) {
      newSet.delete(goal);
    } else {
      newSet.add(goal);
    }
    setGoalFilter(newSet);
  };

  const exportRows = filteredUsers.map((user) => ({
    nombre: user.name,
    email: user.email ?? "Sin email",
    objetivo: user.goal,
    alimentacion: user.diet,
    planActivo: user.plan ?? "free",
    estadoPlan: user.status ?? "pending",
    plan: user.complete ? "Completo" : "Pendiente",
    alta: user.createdAt,
    ultimoAcceso: user.lastAccess,
  }));

  const downloadBlob = (filename: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const headers = ["Nombre", "Email", "Objetivo", "Alimentación", "Plan activo", "Estado", "Plan", "Alta", "Último acceso"];
    const rows = exportRows.map((row) => [
      row.nombre,
      row.email,
      row.objetivo,
      row.alimentacion,
      row.planActivo,
      row.estadoPlan,
      row.plan,
      row.alta,
      row.ultimoAcceso,
    ]);

    const csv = [headers, ...rows]
      .map((line) =>
        line
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n");

    downloadBlob(`usuarios-${new Date().toISOString().slice(0, 10)}.csv`, new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  };

  const exportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Usuarios");
    XLSX.writeFile(workbook, `usuarios-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF();
    const total = exportRows.length;
    const completed = exportRows.filter((row) => row.plan === "Completo").length;
    const pending = total - completed;
    const goalCounts = exportRows.reduce<Record<string, number>>((acc, row) => {
      acc[row.objetivo] = (acc[row.objetivo] ?? 0) + 1;
      return acc;
    }, {});
    const topGoal = Object.entries(goalCounts).sort((a, b) => b[1] - a[1])[0];

    doc.setFillColor(24, 35, 31);
    doc.rect(0, 0, 210, 24, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text("Reporte ejecutivo", 14, 15);

    doc.setTextColor(24, 35, 31);
    doc.setFontSize(11);
    doc.text(`Fecha: ${new Date().toLocaleDateString("es-ES")}`, 14, 34);
    doc.text(`Cohorte filtrado: ${total} usuarios`, 14, 41);

    const metricY = 54;
    const metrics = [
      { label: "Total", value: String(total) },
      { label: "Completos", value: String(completed) },
      { label: "Pendientes", value: String(pending) },
      { label: "Objetivo principal", value: topGoal ? `${topGoal[0]} (${topGoal[1]})` : "Sin datos" },
    ];

    metrics.forEach((metric, index) => {
      const x = 14 + index * 47;
      doc.setFillColor(244, 241, 233);
      doc.roundedRect(x, metricY, 42, 18, 2, 2, "F");
      doc.setTextColor(104, 115, 107);
      doc.setFontSize(8);
      doc.text(metric.label, x + 3, metricY + 6);
      doc.setTextColor(24, 35, 31);
      doc.setFontSize(10);
      const valueText = metric.value.length > 14 ? `${metric.value.slice(0, 14)}…` : metric.value;
      doc.text(valueText, x + 3, metricY + 13);
    });

    doc.setTextColor(24, 35, 31);
    doc.setFontSize(11);
    doc.text("Distribución por objetivo", 14, 86);

    let yPosition = 94;
    Object.entries(goalCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .forEach(([goal, count]) => {
        doc.setFontSize(10);
        doc.text(`• ${goal}: ${count} usuarios`, 18, yPosition);
        yPosition += 8;
      });

    yPosition += 10;
    doc.text("Usuarios", 14, yPosition);
    yPosition += 8;

    exportRows.slice(0, 14).forEach((row, index) => {
      if (yPosition > 260) {
        doc.addPage();
        yPosition = 18;
      }

      doc.setFillColor(index % 2 === 0 ? 248 : 255, 247, 241);
      doc.rect(12, yPosition - 5, 186, 15, "F");
      doc.setTextColor(24, 35, 31);
      doc.setFontSize(9);
      doc.text(`${index + 1}. ${row.nombre} • ${row.objetivo} • ${row.plan}`, 16, yPosition + 2);
      yPosition += 16;
    });

    doc.save(`reporte-ejecutivo-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="space-y-4">
      {accountNotice && <p role={accountNotice.error ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${accountNotice.error ? "bg-[#fff1e9] text-[#a23e38]" : "bg-[#eef8f5] text-[#08786f]"}`}>{accountNotice.text}</p>}
      <section className="overflow-hidden rounded-[1.5rem] border border-[#e1e9eb] bg-white">
        <div className="space-y-4 border-b border-[#edf2f1] p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#08786f]">Administración / Personas</p>
              <h2 className="mt-2 text-2xl font-semibold">Tus usuarios.</h2>
              <p className="mt-2 text-sm text-[#647b82]">Encuentra una persona, revisa su ficha y accede a sus opciones de gestión.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-[#68736b]">
                {filteredUsers.length} de {users.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportCsv}
                  disabled={filteredUsers.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#d3dbcf] bg-white px-3 py-2 text-xs font-semibold text-[#18231f] hover:bg-[#eef0e8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download size={14} />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={exportExcel}
                  disabled={filteredUsers.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#d3dbcf] bg-white px-3 py-2 text-xs font-semibold text-[#18231f] hover:bg-[#eef0e8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download size={14} />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={exportPdf}
                  disabled={filteredUsers.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#d3dbcf] bg-white px-3 py-2 text-xs font-semibold text-[#18231f] hover:bg-[#eef0e8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download size={14} />
                  Resumen
                </button>
              </div>
            </div>
          </div>

          {/* Search input */}
          <input
            type="text"
            placeholder="Buscar por nombre, email u objetivo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-[#dce8e7] bg-[#f8fbfa] px-4 text-sm placeholder-[#71858c] focus:border-[#08786f] focus:outline-none"
          />

          {/* Filtros avanzados */}
          <details className="rounded-xl border border-[#dce8e7] p-4">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#315d5a]"><SlidersHorizontal size={16} aria-hidden="true" /> Filtros</summary>
            <div className="mt-4 space-y-3">
            {/* Estado filter */}
            <div>
              <p className="text-xs font-semibold text-[#819078]">Estado de planificación</p>
              <div className="mt-2 flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={statusFilter.has("Completo")}
                    onChange={() => toggleStatusFilter("Completo")}
                    className="h-4 w-4 rounded border-[#d3dbcf] accent-[#60703d]"
                  />
                  <span className="text-sm text-[#68736b]">Completo</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={statusFilter.has("Pendiente")}
                    onChange={() => toggleStatusFilter("Pendiente")}
                    className="h-4 w-4 rounded border-[#d3dbcf] accent-[#60703d]"
                  />
                  <span className="text-sm text-[#68736b]">Pendiente</span>
                </label>
              </div>
            </div>

            {/* Goal filter */}
            {uniqueGoals.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-[#819078]">Objetivo</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {uniqueGoals.map((goal) => (
                    <label key={goal} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={goalFilter.has(goal)}
                        onChange={() => toggleGoalFilter(goal)}
                        className="h-4 w-4 rounded border-[#d3dbcf] accent-[#60703d]"
                      />
                      <span className="text-sm text-[#68736b]">{goal}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Botón limpiar filtros */}
            {(statusFilter.size > 0 || goalFilter.size > 0) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter(new Set());
                  setGoalFilter(new Set());
                }}
                className="text-xs font-semibold text-[#60703d] hover:text-[#18231f]"
              >
                Limpiar filtros
              </button>
            )}
            </div>
          </details>
        </div>

        <div className="flex items-center gap-3 border-b border-[#edf2f1] px-5 py-4"><span className="grid size-10 place-items-center rounded-xl bg-[#e7f6f3] text-[#08786f]"><Users size={18} aria-hidden="true" /></span><div><h3 className="text-sm font-semibold">Directorio</h3><p className="mt-1 text-xs text-[#71858c]">Selecciona una ficha para ver sus opciones.</p></div></div>
        {filteredUsers.length ? <ul className="divide-y divide-[#edf2f1]">{filteredUsers.map((user) => <li key={user.id}><button type="button" onClick={() => setSelectedUserId(user.id)} aria-label={`Ver ficha de ${user.name}`} aria-pressed={selectedUserId === user.id} className={`flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-[#f8fbfa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac] sm:flex-nowrap ${selectedUserId === user.id ? "bg-[#f1f8f6]" : ""}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-sm font-bold text-[#08786f]">{user.name[0]}</span><span className="min-w-[160px] flex-1"><span className="block text-sm font-semibold">{user.name}</span><span className="mt-1 block break-all text-xs text-[#71858c]">{user.email || "Sin correo"}</span></span><span className="w-full text-xs text-[#71858c] sm:w-40">{user.goal}</span><span className="rounded-full bg-[#f1f5f6] px-3 py-1.5 text-xs font-semibold text-[#526e75]">{subscriptionLabel(user.plan)}</span><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${user.complete ? "bg-[#eef8f5] text-[#08786f]" : "bg-[#fff5e9] text-[#98632e]"}`}>{user.complete ? "Plan completo" : "Plan pendiente"}</span>{user.blocked && <span className="rounded-full bg-[#fff1e9] px-3 py-1.5 text-xs font-semibold text-[#99522e]">Bloqueado</span>}<ChevronRight size={17} aria-hidden="true" className="ml-auto text-[#91a5a9]" /></button></li>)}</ul> : <p className="px-5 py-10 text-center text-sm text-[#71858c]">No hay usuarios que coincidan con la búsqueda y los filtros.</p>}
      </section>

      {selectedUser ? (
        <div key={selectedUser.id} ref={detailsRef}><section className="rounded-[1.5rem] border border-[#b8d8d1] bg-white p-5 sm:p-6">
          {/* Header del usuario seleccionado */}
          <div className="mb-6 border-b border-[#d3dbcf] pb-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#08786f]">Ficha de usuario</p>
                <h3 className="mt-2 text-2xl font-semibold text-[#18231f]">{selectedUser.name}</h3>
                <p className="mt-1 text-sm text-[#68736b]">{selectedUser.email}</p>
                <p className="mt-2 text-xs font-semibold text-[#526e75]">Acceso: {selectedUser.blocked ? "Bloqueado" : "Sin bloqueo"}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#68736b] hover:bg-[#f0ede4] hover:text-[#18231f]"
              >
                ✕ Cerrar
              </button>
            </div>
          </div>

          {/* Formularios y acciones */}
          <div className="space-y-6">
            <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <AdminUserForm
                userId={selectedUser.id}
                initialName={selectedUser.name === "Sin perfil" ? "" : selectedUser.name}
                initialGoal={selectedUser.goal === "Pendiente" ? "Ganar masa muscular" : selectedUser.goal}
                initialDiet={selectedUser.diet === "No indicada" ? "Omnívoro" : selectedUser.diet}
                initialTargetWeight={selectedUser.targetWeight}
                initialPlan={selectedUser.plan ?? "free"}
              />
              <AdminPlanActions userId={selectedUser.id} />
            </section>

            <AdminRestrictionsForm userId={selectedUser.id} />
            <AdminAccountActions userId={selectedUser.id} email={selectedUser.email} name={selectedUser.name} blocked={selectedUser.blocked} protectedAccount={selectedUser.protectedAccount} enabled={accountControlsEnabled && selectedUser.accountControlsAllowed} onDeleted={() => { setSelectedUserId(null); setAccountNotice({ error: false, text: "Cuenta eliminada. Las suscripciones identificadas en Stripe se han cancelado." }); }} onDeleteError={(text) => setAccountNotice({ error: true, text })} />
          </div>
        </section></div>
      ) : null}
    </div>
  );
}

export function SubscriptionPanel({ users, giftsEnabled }: { users: UserRow[]; giftsEnabled: boolean }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selectedUserId) detailsRef.current?.scrollIntoView({ block: "start" });
  }, [selectedUserId]);
  const paidUsers = users.filter((user) => user.plan && user.plan !== "free").length;
  const planCounts = [
    ["Free", users.filter((user) => !user.plan || user.plan === "free").length],
    ["Mensual", users.filter((user) => user.plan === "monthly" || user.plan === "starter").length],
    ["Cada 3 meses", users.filter((user) => user.plan === "quarterly" || user.plan === "pro").length],
    ["Anual", users.filter((user) => user.plan === "annual" || user.plan === "elite").length],
  ] as const;
  const planLabel = (plan: UserRow["plan"]) => {
    if (plan === "monthly" || plan === "starter") return "Mensual";
    if (plan === "quarterly" || plan === "pro") return "Cada 3 meses";
    if (plan === "annual" || plan === "elite") return "Anual";
    return "Free";
  };
  const filteredUsers = users.filter((user) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = !term || user.name.toLowerCase().includes(term) || (user.email ?? "").toLowerCase().includes(term);
    const matchesPlan = planFilter === "all" || planLabel(user.plan).toLowerCase() === ({ free: "free", monthly: "mensual", quarterly: "cada 3 meses", annual: "anual" }[planFilter] ?? "");
    return matchesSearch && matchesPlan;
  });
  const selectedUser = users.find((user) => user.id === selectedUserId) ?? null;
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";

  return <section aria-labelledby="subscription-panel-title">
    <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Administración / Suscripciones</p><h2 id="subscription-panel-title" className="mt-2 text-2xl font-semibold tracking-tight">Planes y regalos</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#647b82]">Busca a una persona para revisar su plan y gestionar su acceso.</p></div>
    <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
      <div className="rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5"><span className="grid size-10 place-items-center rounded-xl bg-[#fff3e8] text-[#aa6b2a]"><CreditCard size={18} aria-hidden="true" /></span><p className="mt-4 text-sm text-[#647b82]">Planes de pago en perfil</p><p className="mt-2 text-3xl font-semibold">{paidUsers}</p><p className="mt-2 text-xs leading-5 text-[#71858c]">Incluye planes asignados manualmente y pruebas; no confirma cobros.</p></div>
      <div className="rounded-[1.4rem] border border-[#e1e9eb] bg-white p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Distribución en perfiles</p><h3 className="mt-2 text-lg font-semibold">Planes seleccionados</h3><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{planCounts.map(([label, count]) => <div key={label} className="rounded-xl bg-[#f6faf9] p-3"><p className="text-xs text-[#71858c]">{label}</p><p className="mt-1 text-xl font-semibold">{count}</p></div>)}</div></div>
    </div>
    <p className="mt-4 rounded-xl border border-[#eadfcf] bg-[#fffaf3] px-4 py-3 text-xs leading-5 text-[#795d3e]">Los planes y las fechas proceden del perfil. Esta vista no comprueba si se ha realizado un cobro en Stripe.</p>
    <section className="mt-6 overflow-hidden rounded-[1.5rem] border border-[#e1e9eb] bg-white" aria-label="Suscripciones por usuario">
      <div className="border-b border-[#edf2f1] p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-lg font-semibold">Cartera de usuarios</h3><p className="mt-1 text-xs text-[#71858c]">Selecciona una persona para ver sus opciones.</p></div><p className="text-xs text-[#71858c]">{filteredUsers.length} de {users.length} usuarios</p></div><div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]"><label className="relative"><span className="sr-only">Buscar por nombre o email</span><Search size={18} aria-hidden="true" className="absolute left-4 top-3.5 text-[#7b9699]" /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Buscar por nombre o email" className="min-h-11 w-full rounded-xl border border-[#dce8e7] bg-[#f8fbfa] pl-11 pr-4 text-sm outline-none focus:border-[#08786f]" /></label><label><span className="sr-only">Filtrar por plan</span><select value={planFilter} onChange={(event) => setPlanFilter(event.target.value)} className="min-h-11 w-full rounded-xl border border-[#dce8e7] bg-[#f8fbfa] px-3 text-sm text-[#173b44] outline-none focus:border-[#08786f]"><option value="all">Todos los planes</option><option value="free">Free</option><option value="monthly">Mensual</option><option value="quarterly">Cada 3 meses</option><option value="annual">Anual</option></select></label></div></div>
      {filteredUsers.length ? <ul className="divide-y divide-[#edf2f1]">{filteredUsers.map((user) => <li key={user.id}><button type="button" onClick={() => setSelectedUserId(user.id)} aria-label={`Ver plan de ${user.name}${user.email ? `, ${user.email}` : ""}`} aria-pressed={selectedUserId === user.id} className={`flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-[#f8fbfa] sm:flex-nowrap ${selectedUserId === user.id ? "bg-[#f1f8f6]" : ""} ${focus}`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e7f6f3] text-sm font-bold text-[#08786f]">{user.name[0]}</span><span className="min-w-[155px] flex-1"><span className="block text-sm font-semibold">{user.name}</span><span className="mt-1 block break-all text-xs text-[#71858c]">{user.email ?? "Sin email"}</span></span><span className="rounded-full bg-[#f1f5f6] px-3 py-1.5 text-xs font-semibold text-[#526e75]">{planLabel(user.plan)}</span>{giftsEnabled && user.gift && <span className="rounded-full bg-[#f1eef9] px-3 py-1.5 text-xs font-semibold text-[#7550a4]">{user.gift.status === "preparing" ? "Regalo en preparación" : "Regalo registrado"}</span>}<span className="text-xs text-[#71858c]">{user.renewsAt ? `Fecha en perfil: ${formatSubscriptionDate(user.renewsAt)}` : "Sin fecha en perfil"}</span><ChevronRight size={17} aria-hidden="true" className="ml-auto text-[#91a5a9]" /></button></li>)}</ul> : <p className="px-5 py-10 text-center text-sm text-[#71858c]">No hay usuarios con esos filtros.</p>}
    </section>
    {selectedUser && <div ref={detailsRef}><SubscriptionEditor key={selectedUser.id} user={selectedUser} giftsEnabled={giftsEnabled} onClose={() => setSelectedUserId(null)} /></div>}
  </section>;
}

function SubscriptionEditor({ user, onClose, giftsEnabled }: { user: UserRow; onClose: () => void; giftsEnabled: boolean }) {
  const [plan, setPlan] = useState<UserRow["plan"]>(user.plan ?? "free");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [giftMonths, setGiftMonths] = useState(user.gift?.months ?? 3);
  const [giftMessage, setGiftMessage] = useState<string | null>(null);
  const [savingGift, setSavingGift] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);

  async function assignGift() {
    setSavingGift(true);
    setGiftMessage(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}/premium-gift`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ months: giftMonths }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo asignar el regalo.");
      window.location.reload();
    } catch (error) {
      setGiftMessage(error instanceof Error ? error.message : "No se pudo asignar el regalo.");
    } finally {
      setSavingGift(false);
    }
  }

  async function removeGift() {
    if (!user.gift) return;
    setSavingGift(true);
    setGiftMessage(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}/premium-gift`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giftId: user.gift.id }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se pudo retirar el regalo.");
      window.location.reload();
    } catch (error) {
      setGiftMessage(error instanceof Error ? error.message : "No se pudo retirar el regalo.");
    } finally {
      setSavingGift(false);
    }
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscriptionPlan: plan }) });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "No se ha podido actualizar el plan.");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se ha podido actualizar el plan.");
    } finally {
      setSaving(false);
    }
  }

  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#375dac]";
  return <section className="mt-6 overflow-hidden rounded-[1.5rem] border border-[#b8d8d1] bg-white" aria-labelledby="subscription-editor-title">
    <div className="flex flex-wrap items-start justify-between gap-4 bg-[#173b44] p-5 text-white sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#a6eee0]">Ficha de suscripción</p><h3 id="subscription-editor-title" className="mt-1 text-xl font-semibold">{user.name}</h3><p className="mt-1 break-all text-xs text-[#c8dfdc]">{user.email ?? "Sin email"}</p></div><button type="button" onClick={onClose} className={`inline-flex min-h-10 items-center gap-2 rounded-full border border-white/25 px-3 text-xs font-semibold ${focus}`}><X size={15} aria-hidden="true" /> Cerrar ficha</button></div>
    <div className="p-5 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-[#f8fbfa] p-4"><p className="text-xs text-[#71858c]">Plan en perfil</p><p className="mt-2 text-sm font-semibold">{subscriptionLabel(normalizeSubscriptionPlan(user.plan))}</p></div><div className="rounded-2xl bg-[#f8fbfa] p-4"><p className="text-xs text-[#71858c]">Inicio en perfil</p><p className="mt-2 text-sm font-semibold">{user.startedAt ? formatSubscriptionDate(user.startedAt) : "No indicado"}</p></div><div className="rounded-2xl bg-[#f8fbfa] p-4"><p className="text-xs text-[#71858c]">Renovación en perfil</p><p className="mt-2 text-sm font-semibold">{formatSubscriptionDate(user.renewsAt)}</p><p className="mt-1 text-xs text-[#71858c]">{user.autoRenew && user.renewsAt ? "Automática según perfil" : "Automática no indicada o desactivada"}</p></div></div>
      <div className={`mt-5 grid gap-4 ${giftsEnabled ? "lg:grid-cols-2" : ""}`}>
        <section className="rounded-2xl border border-[#e1e9eb] p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#08786f]">Perfil</p><h4 className="mt-2 text-lg font-semibold">Cambiar plan manualmente</h4><p className="mt-2 text-xs leading-5 text-[#71858c]">Este cambio modifica el perfil, no cancela ni modifica una suscripción de Stripe. Al guardar se inicia un nuevo periodo en el perfil.</p><label className="mt-4 block text-xs font-semibold text-[#526e75]">Nuevo plan activo<select value={plan} onChange={(event) => setPlan(event.target.value as UserRow["plan"])} className="mt-2 block min-h-11 w-full rounded-xl border border-[#dce8e7] bg-[#f8fbfa] px-3 text-sm font-medium text-[#173b44] outline-none focus:border-[#08786f]"><option value="free">Free</option><option value="monthly">Mensual</option><option value="quarterly">Cada 3 meses</option><option value="annual">Anual</option></select></label><button type="button" disabled={saving} onClick={save} className={`mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#173b44] px-4 text-sm font-semibold text-white disabled:opacity-60 ${focus}`}>{saving ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />} {saving ? "Guardando..." : "Guardar plan activo"}</button>{message && <p role="alert" className="mt-3 text-sm text-[#a23e38]">{message}</p>}</section>
        {giftsEnabled && <section className="rounded-2xl border border-[#e1e9eb] p-5"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#7550a4]"><Gift size={15} aria-hidden="true" /> Regalo Premium</p><h4 className="mt-2 text-lg font-semibold">Gestionar regalo</h4><p className="mt-2 text-xs leading-5 text-[#71858c]">Si ya tiene una suscripción de pago compatible, el regalo comenzará al terminar el periodo pagado y el siguiente cobro se programará para después.</p>{user.gift && <p className="mt-3 rounded-xl bg-[#f7f4fc] p-3 text-xs leading-5 text-[#7550a4]">{user.gift.status === "preparing" ? "Programación pendiente de completar. Reinténtala antes de retirar el regalo." : `Regalo: ${user.gift.months} meses, del ${formatSubscriptionDate(user.gift.starts_at)} al ${formatSubscriptionDate(user.gift.ends_at)}.`}</p>}<div className="mt-4 flex flex-wrap items-end gap-3"><label className="text-xs font-semibold text-[#526e75]">Duración<select value={giftMonths} onChange={(event) => setGiftMonths(Number(event.target.value))} disabled={savingGift || user.gift?.status === "preparing"} className="mt-2 block min-h-11 rounded-xl border border-[#dce8e7] bg-[#f8fbfa] px-3 text-sm text-[#173b44] disabled:opacity-60"><option value={1}>1 mes</option><option value={3}>3 meses</option><option value={6}>6 meses</option><option value={12}>12 meses</option></select></label><button type="button" disabled={savingGift || confirmRemoval} onClick={assignGift} className={`min-h-11 rounded-full bg-[#173b44] px-4 text-sm font-semibold text-white disabled:opacity-60 ${focus}`}>{savingGift ? "Procesando..." : user.gift?.status === "preparing" ? "Reintentar programación" : "Asignar regalo"}</button>{user.gift?.status === "active" && !confirmRemoval && <button type="button" disabled={savingGift} onClick={() => setConfirmRemoval(true)} className={`min-h-11 rounded-full border border-[#e4b7b2] px-4 text-sm font-semibold text-[#a23e38] disabled:opacity-60 ${focus}`}>Retirar regalo</button>}</div>{confirmRemoval && <div className="mt-4 rounded-xl border border-[#eadbd4] bg-[#fffaf8] p-4"><p className="text-sm leading-5 text-[#854d37]">Se retirará el regalo. Si aún no ha comenzado, se respetará el periodo pagado. Si ya está en curso y hay una suscripción activa, Stripe intentará cobrar al retirarlo. Si la renovación estaba cancelada, no se reactivará ni se cobrará.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={savingGift} onClick={removeGift} className={`min-h-10 rounded-full bg-[#a23e38] px-4 text-xs font-semibold text-white disabled:opacity-60 ${focus}`}>{savingGift ? "Retirando..." : "Confirmar retirada"}</button><button type="button" disabled={savingGift} onClick={() => setConfirmRemoval(false)} className={`min-h-10 rounded-full border border-[#eadbd4] px-4 text-xs font-semibold text-[#854d37] disabled:opacity-60 ${focus}`}>Volver</button></div></div>}{giftMessage && <p role="alert" className="mt-3 text-sm text-[#a23e38]">{giftMessage}</p>}</section>}
      </div>
    </div>
  </section>;
}
