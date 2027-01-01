import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rawEvents } from "@/db/schema";
/** The job runs once an hour, so it also takes what would expire before its next turn. */
export async function purgeRawEvents() {
  const deleted = await getDb().delete(rawEvents).where(sql`${rawEvents.purgeAfter} < now() + interval '1 hour'`).returning({ id: rawEvents.id });
  return deleted.length;
}
