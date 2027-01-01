import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { perRequest, requestDatabaseUrl } from "@/lib/request-scope";
import * as schema from "./schema";

type Connection = ReturnType<typeof postgres>;
const shared = globalThis as unknown as { kickbackSql?: Connection };
export type Db = ReturnType<typeof createDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
let testDb: Db | undefined;
function createDb(connection: Connection) {
  return drizzle(connection, { schema });
}
// Array types are handled by Drizzle, so skip the extra lookup on every connection.
const requestDb = perRequest(() =>
  createDb(postgres(requestDatabaseUrl()!, { max: 5, fetch_types: false })),
);
/** The database for the current request, or the shared one on an ordinary server. */
export function getDb(): Db {
  if (testDb) return testDb;
  // Cloudflare closes a request's connections itself when the request ends.
  if (requestDatabaseUrl()) return requestDb();
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  shared.kickbackSql ??= postgres(process.env.DATABASE_URL, {
    max: Math.max(1, Math.min(20, Number(process.env.PG_POOL_MAX ?? 5))),
    connect_timeout: 10,
    idle_timeout: 20,
  });
  return createDb(shared.kickbackSql);
}
export function setTestDb(db?: Db) {
  if (process.env.NODE_ENV !== "test")
    throw new Error("Test database injection is disabled");
  testDb = db;
}
export async function closeDb() {
  await shared.kickbackSql?.end();
  shared.kickbackSql = undefined;
}
