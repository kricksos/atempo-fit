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
const { NutritionRestrictionNotice } = require("../src/components/nutrition-restriction-notice.tsx");
const { PremiumLock } = require("../src/components/premium-lock.tsx");
Module._load = originalLoad;

function render(premium, nutritionNotice = null) {
  return renderToStaticMarkup(React.createElement(DashboardTabs, {
    premiumAccess: premium,
    overview: "Resumen de ejemplo",
    training: "Entrenamiento de ejemplo",
    nutrition: premium ? "Dieta de ejemplo" : React.createElement(PremiumLock, { section: "nutricion" }),
    progress: premium ? "Medidas de ejemplo" : React.createElement(PremiumLock, { section: "progreso" }),
    reviewNotice: "Aviso de revisión",
    nutritionNotice,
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
const props = { restrictions: ["nuts", "gluten"], hasActivePlan: true, planSnapshot: { food_restrictions: ["gluten", "nuts"] }, reviewNeeded: false };
const notice = renderToStaticMarkup(React.createElement(NutritionRestrictionNotice, props));
assert.match(notice, /Frutos secos · Gluten/);
assert.match(notice, /alimentos, ingredientes, etiquetas y posible contaminación cruzada/);
assert.match(notice, /profesional sanitario/);
assert.doesNotMatch(notice, /Revisar mi dieta|adaptada|segura/);
for (const changed of [{ planSnapshot: null }, { planSnapshot: { food_restrictions: ["nuts"] } }, { reviewNeeded: true }, { restrictions: ["nuts", "unknown"] }]) {
  const stale = renderToStaticMarkup(React.createElement(NutritionRestrictionNotice, { ...props, ...changed }));
  assert.match(stale, /podría no reflejar estas restricciones/);
  assert.match(stale, /href="\/checkin\?mode=nutrition"/);
}
assert.match(renderToStaticMarkup(React.createElement(NutritionRestrictionNotice, { ...props, restrictions: ["nuts", "unknown"] })), /Otra restricción sin identificar/);
assert.equal(renderToStaticMarkup(React.createElement(NutritionRestrictionNotice, { ...props, restrictions: [] })), "");
assert.doesNotMatch(renderToStaticMarkup(React.createElement(NutritionRestrictionNotice, { ...props, hasActivePlan: false, planSnapshot: null })), /Revisar mi dieta/);
tab = "nutrition";
const nutrition = render(true, React.createElement(NutritionRestrictionNotice, props));
assert.ok(nutrition.indexOf("Aviso de revisión") < nutrition.indexOf("Alergias o intolerancias registradas"));
assert.ok(nutrition.indexOf("Alergias o intolerancias registradas") < nutrition.indexOf("Dieta de ejemplo"));
tab = "training";
assert.doesNotMatch(render(true, React.createElement(NutritionRestrictionNotice, props)), /Alergias o intolerancias registradas/);
console.log("Interfaz Premium: bloqueos Free, contenido de pago y entrenamiento comprobados.");
