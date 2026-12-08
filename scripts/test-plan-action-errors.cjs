/* eslint-disable @typescript-eslint/no-require-imports -- Client components run with synthetic hooks and requests. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");

let states = [];
let cursor = 0;
const hooks = {
  ...React,
  useState(initial) {
    const index = cursor++;
    if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
    return [states[index], (value) => { states[index] = typeof value === "function" ? value(states[index]) : value; }];
  },
  useMemo: (factory) => factory(),
};
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "react") return hooks;
  return originalLoad.call(this, request, parent, isMain);
};
const { ProgressPanel } = require("../src/components/progress-panel.tsx");
const { NutritionHistoryList } = require("../src/components/nutrition-history-list.tsx");
Module._load = originalLoad;

function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object") return [];
  return [node, ...elements(node.props?.children)];
}
function text(node) {
  if (Array.isArray(node)) return node.map(text).join("");
  if (typeof node === "string" || typeof node === "number") return String(node);
  return node?.props ? text(node.props.children) : "";
}
function render(component, props) {
  cursor = 0;
  return component(props);
}
function element(root, type, label) {
  const found = elements(root).find((item) => item.type === type && text(item).includes(label));
  assert.ok(found, `Expected ${type}: ${label}`);
  return found;
}

const date = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const measurement = (id, days) => ({ id, measuredAt: date(days), weightKg: 80, waistCm: null, chestCm: null, armCm: null, thighCm: null });
const progressProps = { entries: [measurement("old", 21), measurement("new", 0)], primaryGoal: "Perder grasa", targetWeightKg: 70, daysSinceLastMeasurement: 0 };
const version = (id, active) => ({ id, active, versionNumber: active ? 2 : 1, calories: 2000, proteinGrams: 100, carbsGrams: 200, fatsGrams: 60, mealCount: 3, goal: "Ejemplo", reason: "Ejemplo", createdAt: "2026-01-01", restrictions: [] });
const nutritionProps = { versions: [version("active", true), version("old", false)] };

async function main() {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const originalError = console.error;
  let reloads = 0;
  globalThis.window = { confirm: () => true, location: { reload: () => { reloads++; } } };
  console.error = () => {};
  try {
    for (const component of ["progress", "nutrition"]) {
      for (const scenario of ["offline", "server", "bad", "success"]) {
        states = [];
        globalThis.fetch = async () => {
          if (scenario === "offline") throw new Error("offline");
          if (scenario === "server") return Response.json({ error: "server" }, { status: 500 });
          if (scenario === "bad") return Response.json({ error: "Petición rechazada" }, { status: 400 });
          return Response.json({ adjusted: true, nutritionAdjusted: true, workoutAdjusted: false, calories: 1800 });
        };
        const Component = component === "progress" ? ProgressPanel : NutritionHistoryList;
        const props = component === "progress" ? progressProps : nutritionProps;
        const action = component === "progress" ? "Reajustar plan" : "Activar esta dieta";
        const before = render(Component, props);
        await element(before, "button", action).props.onClick();
        const after = render(Component, props);
        const button = element(after, "button", action);
        if (scenario === "offline" || scenario === "server") {
          assert.equal(button.props.disabled, true, `${component}: ${scenario}`);
          element(after, "a", "Recargar y comprobar");
          element(after, "p", "No hemos podido confirmar");
          if (component === "nutrition") element(after, "span", "Estado sin confirmar");
        } else if (scenario === "bad") {
          assert.equal(button.props.disabled, false);
          element(after, "p", "Petición rechazada");
        } else if (component === "progress") {
          assert.equal(button.props.disabled, false);
          element(after, "p", "tu dieta ahora tiene 1800 kcal");
        } else {
          assert.equal(reloads, 1);
        }
      }
    }
    states = [];
    globalThis.fetch = async () => new Response("invalid", { status: 200 });
    await element(render(ProgressPanel, progressProps), "button", "Reajustar plan").props.onClick();
    const invalid = render(ProgressPanel, progressProps);
    assert.equal(element(invalid, "button", "Reajustar plan").props.disabled, true);
    element(invalid, "a", "Recargar y comprobar");
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.window = originalWindow;
    console.error = originalError;
  }
  console.log("Acciones de planes: errores inciertos, rechazos y éxito verificados sin peticiones reales.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
