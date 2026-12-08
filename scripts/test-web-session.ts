import assert from "node:assert/strict";

import { measuresWebPath, nextWebSession, webSessionRequestSchema } from "../src/features/analytics/web-session";

const userId = "550e8400-e29b-41d4-a716-446655440000";
const secondUser = "550e8400-e29b-41d4-a716-446655440001";
const firstId = "550e8400-e29b-41d4-a716-446655440002";
const nextId = "550e8400-e29b-41d4-a716-446655440003";
const first = nextWebSession(null, userId, 100000, 10000, () => firstId);
assert.equal(first.sessionId, firstId);
assert.equal(nextWebSession(first, userId, 130000, 30000, () => nextId).sessionId, firstId);
assert.equal(nextWebSession(first, userId, 100000 + 30 * 60000 + 1001, 1000, () => nextId).sessionId, nextId);
assert.equal(nextWebSession(first, secondUser, 130000, 30000, () => nextId).sessionId, nextId);
assert.equal(measuresWebPath("/workout/example"), true);
assert.equal(measuresWebPath("/account"), true);
assert.equal(measuresWebPath("/admin"), false);
assert.equal(measuresWebPath("/preview-analitica-uso"), false);
assert.equal(measuresWebPath("/login"), false);
assert.equal(webSessionRequestSchema.safeParse({ userId, sessionId: firstId, durationMs: 60000 }).success, true);
assert.equal(webSessionRequestSchema.safeParse({ userId, sessionId: firstId, durationMs: 60001 }).success, false);
assert.equal(webSessionRequestSchema.safeParse({ userId, sessionId: firstId, durationMs: 10, url: "/private" }).success, false);
console.log("Sesiones web: vencimiento, cuentas, rutas y validación comprobados.");
