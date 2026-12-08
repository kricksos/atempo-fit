import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { AdminWorkspace, SubscriptionPanel } from "../src/components/admin-workspace";
import { buildAdminAnalytics } from "../src/features/admin/analytics";
import { buildAdminOverview } from "../src/features/admin/overview";

const now = Date.parse("2026-01-31T12:00:00Z");
const day = 86400000;
const users = [
  { id: "active", created_at: new Date(now - day).toISOString() },
  { id: "cancelled", created_at: new Date(now - 7 * day).toISOString() },
  { id: "expired", created_at: new Date(now - 30 * day).toISOString() },
  { id: "paused", created_at: new Date(now - 31 * day).toISOString() },
  { id: "free", created_at: new Date(now + day).toISOString() },
];
const profiles = [
  { user_id: "active", subscription_plan: "starter", subscription_status: "active", subscription_auto_renew: true },
  { user_id: "cancelled", subscription_plan: "monthly", subscription_status: "cancelled", subscription_renews_at: new Date(now + day).toISOString() },
  { user_id: "expired", subscription_plan: "annual", subscription_status: "cancelled", subscription_renews_at: new Date(now).toISOString() },
  { user_id: "paused", subscription_plan: "quarterly", subscription_status: "paused" },
  { user_id: "free", subscription_plan: "free", subscription_status: "active" },
  { user_id: "unknown", subscription_plan: "monthly", subscription_status: "active" },
];
const overview = buildAdminOverview(users, profiles, new Set(["active", "expired", "unknown"]), new Set(["active", "paused", "unknown"]), { 7: 4, 30: 9 }, now);
assert.deepEqual(overview.registrations, { 7: 2, 30: 3 });
assert.deepEqual(overview.sessions, { 7: 4, 30: 9 });
assert.equal(overview.paidAccess, 2);
assert.equal(overview.bothPlans, 1);
assert.deepEqual(overview.recentUserIds, ["free", "active", "cancelled"]);

const markup = renderToStaticMarkup(<AdminWorkspace overview={overview} users={users.map((user) => ({
  id: user.id, name: user.id, blocked: false, protectedAccount: false, accountControlsAllowed: false, goal: "Ejemplo", diet: "Ejemplo", targetWeight: null,
  plan: "free", status: "pending", startedAt: null, renewsAt: null, autoRenew: false,
  gift: null, complete: user.id === "active", createdAt: "Ejemplo", lastAccess: "Ejemplo",
}))} giftsEnabled={false} accountControlsEnabled={false} analytics={buildAdminAnalytics([], [], now)} />);
assert.match(markup, /Planes de pago con acceso/);
assert.match(markup, /incluye planes manuales y pruebas/);
assert.match(markup, /Usuarios recientes/);
assert.match(markup, /Accesos rápidos/);
assert.match(markup, /7 días/);
assert.match(markup, /30 días/);

const subscriptionUsers = users.slice(0, 3).map((user, index) => ({
  id: user.id, name: user.id, email: `${user.id}@example.test`, blocked: false, protectedAccount: false,
  accountControlsAllowed: false, goal: "Ejemplo", diet: "Ejemplo", targetWeight: null,
  plan: (["free", "starter", "annual"] as const)[index], status: "pending" as const,
  startedAt: null, renewsAt: null, autoRenew: false,
  gift: index === 1 ? { id: "gift", status: "preparing", starts_at: "2026-02-01T00:00:00Z", ends_at: "2026-03-01T00:00:00Z", months: 1 } : null,
  complete: false, createdAt: "Ejemplo", lastAccess: "Ejemplo",
}));
const subscriptions = renderToStaticMarkup(<SubscriptionPanel users={subscriptionUsers} giftsEnabled />);
assert.match(subscriptions, /Planes de pago en perfil<\/p><p[^>]*>2<\/p>/);
assert.match(subscriptions, /no confirma cobros/);
assert.match(subscriptions, /Regalo en preparación/);
assert.match(subscriptions, /Mensual/);
assert.match(subscriptions, /No comprueba|no comprueba/);
assert.doesNotMatch(renderToStaticMarkup(<SubscriptionPanel users={subscriptionUsers} giftsEnabled={false} />), /Regalo en preparación/);
console.log("Administración: periodos, acceso, planes y vista general comprobados.");
