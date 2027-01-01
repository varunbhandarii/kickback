import { createHmac } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db";
import { limits } from "@/db/schema";
import { derive } from "./crypto/tenant";
const code = (key: string) =>
  createHmac("sha256", derive("limits")).update(key).digest("base64url");
/**
 * Counts one use of `key` and says whether it is within `max` per window.
 * Every running copy of the app shares the count, so it lives in the database,
 * and it is a single statement, so parallel requests cannot slip past it.
 */
export async function countUse(
  key: string,
  max: number,
  windowMs: number,
  options: { now?: number; db?: Db } = {},
) {
  const now = options.now ?? Date.now(),
    at = sql`${new Date(now).toISOString()}::timestamptz`;
  const [row] = await (options.db ?? getDb())
    .insert(limits)
    .values({ key: code(key), used: 1, resetsAt: new Date(now + windowMs) })
    .onConflictDoUpdate({
      target: limits.key,
      set: {
        used: sql`case when ${limits.resetsAt} <= ${at} then 1 else least(${limits.used} + 1, 1000000) end`,
        resetsAt: sql`case when ${limits.resetsAt} <= ${at} then excluded.resets_at else ${limits.resetsAt} end`,
      },
    })
    .returning();
  return {
    allowed: row.used <= max,
    retryAfterMs: Math.max(0, +row.resetsAt - now),
  };
}
export async function clearUse(key: string, db: Db = getDb()) {
  await db.delete(limits).where(eq(limits.key, code(key)));
}
