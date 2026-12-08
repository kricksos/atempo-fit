/* eslint-disable @typescript-eslint/no-require-imports -- Client navigation is simulated for server rendering. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
let tab = "nutrition";
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "next/navigation") return { useSearchParams: () => new URLSearchParams({ tab }) };
  if (request === "@/components/training-management-card") return { TrainingManagementCard: () => null };
  return originalLoad.call(this, request, parent, isMain);
};
const { DashboardTabs } = require("../src/components/dashboard-tabs.tsx");
const { PremiumLock } = require("../src/components/premium-lock.tsx");
Module._load = originalLoad;

function render(premium) {
  return renderToStaticMarkup(React.createElement(DashboardTabs, {
    premiumAccess: premium,
    overview: "Resumen de ejemplo",
    training: "Entrenamiento de ejemplo",
    nutrition: premium ? "Dieta de ejemplo" : React.createElement(PremiumLock, { section: "nutricion" }),
    progress: premium ? "Medidas de ejemplo" : React.createElement(PremiumLock, { section: "progreso" }),
  }));
}
for (const [section, title, paidContent] of [["nutrition", "Nutrición", "Dieta de ejemplo"], ["progress", "Progreso", "Medidas de ejemplo"]]) {
  tab = section;
  const free = render(false);
  assert.match(free, new RegExp(`Desbloquea ${title}`));
  assert.match(free, new RegExp(`${title}, Premium, bloqueado`));
  assert.doesNotMatch(free, new RegExp(paidContent));
  const paid = render(true);
  assert.match(paid, new RegExp(paidContent));
  assert.doesNotMatch(paid, /Función Premium/);
}
tab = "training";
assert.match(render(false), /Entrenamiento de ejemplo/);
console.log("Interfaz Premium: bloqueos Free, contenido de pago y entrenamiento comprobados.");
