import { z } from "zod";

export const webSessionSegmentSchema = z.object({
  sessionId: z.string().uuid(),
  durationMs: z.number().int().min(1).max(60000),
}).strict();
export const webSessionRequestSchema = webSessionSegmentSchema.extend({ userId: z.string().uuid() });

export const storedWebSessionSchema = z.object({
  userId: z.string().uuid(),
  sessionId: z.string().uuid(),
  lastSeen: z.number().finite().nonnegative(),
}).strict();

export type StoredWebSession = z.infer<typeof storedWebSessionSchema>;

export function nextWebSession(
  previous: StoredWebSession | null,
  userId: string,
  now: number,
  durationMs: number,
  newId: () => string,
): StoredWebSession {
  const segmentStart = now - durationMs;
  const reuse = previous && previous.userId === userId && segmentStart >= previous.lastSeen - 60000 && segmentStart - previous.lastSeen <= 30 * 60000;
  return { userId, sessionId: reuse ? previous.sessionId : newId(), lastSeen: now };
}

export function measuresWebPath(pathname: string) {
  return !["/admin", "/api", "/auth", "/login", "/register", "/forgot-password", "/preview"]
    .some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`) || (prefix === "/preview" && pathname.startsWith("/preview-")));
}
