/* eslint-disable @typescript-eslint/no-require-imports -- Components use synthetic hooks and network calls. */
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");

let states = [];
let cursor = 0;
let signIn;
let signUp;
let signUpOptions;
let destinations = [];
const hooks = {
  ...React,
  useState(initial) {
    const index = cursor++;
    if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
    return [states[index], (value) => { states[index] = typeof value === "function" ? value(states[index]) : value; }];
  },
  useEffect() {},
  useCallback(callback) { return callback; },
};
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === "react") return hooks;
  if (request === "next/navigation") return { useRouter: () => ({ push: (url) => destinations.push(url) }) };
  if (request === "@/lib/supabase/client") return { createClient: () => ({ auth: { signInWithPassword: () => signIn(), signUp: (options) => signUp(options) } }) };
  return originalLoad.call(this, request, parent, isMain);
};
const Login = require("../src/app/login/page.tsx").default;
const Register = require("../src/app/register/page.tsx").default;
const Onboarding = require("../src/app/onboarding/page.tsx").default;
Module._load = originalLoad;

function render(Component) { cursor = 0; return Component(); }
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
function find(root, predicate) {
  const found = elements(root).find(predicate);
  assert.ok(found, "Expected component element");
  return found;
}
function submit(root) { return find(root, (item) => item.type === "form").props.onSubmit({ preventDefault() {} }); }
function storage() {
  const values = new Map([["momentum_onboarding_token", "a".repeat(64)]]);
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
}
function reset() { states = []; destinations = []; }

async function main() {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const originalError = console.error;
  globalThis.window = { location: { search: "", origin: "http://localhost" }, sessionStorage: storage(), localStorage: storage() };
  console.error = () => {};
  try {
    reset();
    signIn = async () => ({ error: null });
    globalThis.fetch = async () => { throw new Error("offline"); };
    await submit(render(Login));
    let view = render(Login);
    assert.match(text(view), /no hemos podido confirmar que tu perfil esté completo/i);
    const retry = find(view, (item) => item.type === "button" && text(item).includes("Reintentar guardar"));
    assert.equal(retry.props.disabled, false);
    let retryBody;
    globalThis.fetch = async (url, options) => {
      retryBody = JSON.parse(options.body);
      return Response.json({ converted: true, planningMode: "manual" });
    };
    retry.props.onClick();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(retryBody.resumeConversion, true);
    assert.deepEqual(destinations, ["/workout/builder"]);

    reset();
    globalThis.fetch = async () => new Response("invalid", { status: 200 });
    await submit(render(Login));
    assert.match(text(render(Login)), /no hemos podido confirmar que tu perfil esté completo/i);
    assert.deepEqual(destinations, []);

    reset();
    signIn = async () => { throw new Error("offline"); };
    await submit(render(Login));
    view = render(Login);
    assert.match(text(view), /no hemos podido confirmar el acceso/i);
    assert.equal(find(view, (item) => item.type === "button" && item.props.type === "submit").props.disabled, false);

    reset();
    signIn = async () => ({ error: { status: 503 } });
    await submit(render(Login));
    assert.match(text(render(Login)), /no hemos podido confirmar el acceso/i);

    reset();
    signUp = async () => { throw new Error("response lost"); };
    view = render(Register);
    find(view, (item) => item.type === "input" && item.props.type === "checkbox").props.onChange({ target: { checked: true } });
    await submit(render(Register));
    view = render(Register);
    assert.match(text(view), /no hemos podido confirmar si se ha creado tu cuenta/i);
    assert.equal(find(view, (item) => item.type === "button" && item.props.type === "submit").props.disabled, true);

    reset();
    signUp = async () => ({ data: { user: null }, error: { status: 503 } });
    view = render(Register);
    find(view, (item) => item.type === "input" && item.props.type === "checkbox").props.onChange({ target: { checked: true } });
    await submit(render(Register));
    assert.match(text(render(Register)), /no hemos podido confirmar si se ha creado tu cuenta/i);

    for (const binding of ["offline", "rejected", "success"]) {
      reset();
      globalThis.window.sessionStorage = storage();
      globalThis.window.localStorage = storage();
      signUp = async (options) => { signUpOptions = options; return { data: { user: { id: "user" } }, error: null }; };
      globalThis.fetch = async () => {
        if (binding === "offline") throw new Error("offline");
        return Response.json({}, { status: binding === "rejected" ? 500 : 200 });
      };
      view = render(Register);
      find(view, (item) => item.type === "input" && item.props.type === "checkbox").props.onChange({ target: { checked: true } });
      await submit(render(Register));
      view = render(Register);
      assert.match(text(view), /confirma tu correo/i);
      assert.equal(text(view).includes("No hemos podido confirmar la vinculación"), binding !== "success");
      if (binding === "success") assert.match(signUpOptions.options.emailRedirectTo, /onboarding_token=/);
    }

    reset();
    states = [16, { training_place: "Casa", meal_count: "4 comidas" }, "a".repeat(64), false, false, false, null, false, false];
    let requests = [];
    globalThis.fetch = async (url) => {
      requests.push(url);
      if (url.endsWith("/convert")) throw new TypeError("offline");
      return Response.json({ saved: true, completed: true });
    };
    const step = () => find(render(Onboarding), (item) => typeof item.props?.onNext === "function");
    await step().props.onNext();
    assert.equal(step().props.backDisabled, true);
    assert.match(text(step().props.status), /comprueba tu conexión/i);
    requests = [];
    globalThis.fetch = async (url) => {
      requests.push(url);
      return Response.json({ converted: true, planningMode: "manual" });
    };
    await step().props.onNext();
    assert.deepEqual(requests, ["/api/onboarding/convert"]);
    assert.deepEqual(destinations, ["/workout/builder"]);

    reset();
    states = [16, { training_place: "Casa", meal_count: "4 comidas" }, "a".repeat(64), false, false, false, null, false, false];
    requests = [];
    let firstComplete = true;
    globalThis.fetch = async (url) => {
      requests.push(url);
      if (url.endsWith("/answer")) return new Response(null, { status: firstComplete ? 200 : 401 });
      if (url.endsWith("/complete") && firstComplete) { firstComplete = false; throw new Error("response lost"); }
      if (url.endsWith("/complete")) return Response.json({ completed: true });
      return Response.json({ converted: true, planningMode: "auto" });
    };
    await step().props.onNext();
    await step().props.onNext();
    assert.deepEqual(requests, ["/api/onboarding/answer", "/api/onboarding/complete", "/api/onboarding/answer", "/api/onboarding/complete", "/api/onboarding/convert"]);
    assert.deepEqual(destinations, ["/plans/generate?from=onboarding"]);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.window = originalWindow;
    console.error = originalError;
  }
  console.log("Acceso y registro: errores de conexión y vinculación verificados sin peticiones reales.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
