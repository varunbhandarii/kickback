import handler from "vinext/server/fetch-handler";
import { withRequestScope } from "../src/lib/request-scope";
type Env = {
  HYPERDRIVE: { connectionString: string };
  SELF: { fetch(url: string, init: RequestInit): Promise<Response> };
  JOBS_BEARER: string;
};
type Context = { waitUntil(work: Promise<unknown>): void };
const worker = {
  /** The database address comes from Cloudflare's pooled link, not from a setting. */
  fetch(request: Request, env: Env, context: Context) {
    const url = env.HYPERDRIVE.connectionString;
    process.env.DATABASE_URL = url;
    return withRequestScope(url, () => handler.fetch(request, env, context));
  },
  /**
   * The hourly timer starts on any free machine in the world. Only requests are
   * placed next to the database, so the timer asks the app itself to do the work.
   */
  async scheduled(_event: unknown, env: Env) {
    const response = await env.SELF.fetch(new URL("/api/jobs/run", process.env.APP_URL).href, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.JOBS_BEARER}` },
    });
    console.info(JSON.stringify({ action: "hourly_jobs", status: response.status, result: await response.text() }));
    if (!response.ok) throw new Error(`Jobs answered ${response.status}`);
  },
};
export default worker;
