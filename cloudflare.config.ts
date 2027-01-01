import { bindings, defineConfig, defineWorker, triggers } from "cf/config";

const text = (name: string, fallback = "") => bindings.text(process.env[name] ?? fallback);
const name = process.env.WORKER_NAME ?? "kickback";

export default defineConfig({
  worker: defineWorker({
    name,
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-31",
    // Lets the daily check open the app's own public address.
    compatibilityFlags: ["global_fetch_strictly_public"],
    // Next to the database: a page asks it several questions, and distance counts for each one.
    placement: { region: "aws:us-east-1" },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/images/*"],
    },
    triggers: [triggers.scheduled({ schedule: "17 * * * *" })],
    env: {
      ASSETS: bindings.assets(),
      // Create this link with query caching off, or pages can show old data for a minute.
      HYPERDRIVE: bindings.hyperdrive({
        id: process.env.HYPERDRIVE_ID ?? "set-when-the-database-link-exists",
        dev: { connectionString: process.env.DATABASE_URL ?? "" },
      }),
      // Lets the hourly timer work next to the database as well, see worker/index.ts.
      SELF: bindings.worker({ worker: name }),
      KICKBACK_ENV: text("KICKBACK_ENV", "sandbox"),
      APP_URL: text("APP_URL", "http://localhost:3000"),
      APP_COMMIT: text("APP_COMMIT"),
      DEMO_MODE: text("DEMO_MODE", "false"),
      AI_ENABLED: text("AI_ENABLED", "true"),
      ANTHROPIC_MODEL: text("ANTHROPIC_MODEL", "claude-opus-5-5"),
      // Calls to Claude per UTC day. A question to the Analyst takes two or three.
      AI_MAX_VIEWER_TURNS_PER_IP_PER_DAY: text("AI_MAX_VIEWER_TURNS_PER_IP_PER_DAY", "15"),
      AI_MAX_VIEWER_TURNS_PER_DAY: text("AI_MAX_VIEWER_TURNS_PER_DAY", "45"),
      AI_MAX_ANALYST_TURNS_GLOBAL_PER_DAY: text("AI_MAX_ANALYST_TURNS_GLOBAL_PER_DAY", "60"),
      AI_MAX_CALLS_GLOBAL_PER_DAY: text("AI_MAX_CALLS_GLOBAL_PER_DAY", "15"),
      AI_MAX_CALLS_PER_MERCHANT_PER_DAY: text("AI_MAX_CALLS_PER_MERCHANT_PER_DAY", "10"),
      // The hourly job deletes a disconnected business within 48 hours.
      TENANT_PURGE_HOURS: text("TENANT_PURGE_HOURS", "47"),
      PAYPAL_CONNECTION_MODE: text("PAYPAL_CONNECTION_MODE", "partner"),
      PAYPAL_PARTNER_ID: text("PAYPAL_PARTNER_ID"),
      PAYPAL_BN_CODE: text("PAYPAL_BN_CODE"),
      PAYPAL_WEBHOOK_ID: text("PAYPAL_WEBHOOK_ID"),
      NEXT_PUBLIC_PAYPAL_CLIENT_ID: text("NEXT_PUBLIC_PAYPAL_CLIENT_ID"),
      PAYPAL_CLIENT_ID: bindings.secret(),
      PAYPAL_CLIENT_SECRET: bindings.secret(),
      KICKBACK_MASTER_KEY: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      JOBS_BEARER: bindings.secret(),
      DEMO_VIEWER_PASSWORD: bindings.secret(),
      DEMO_BUYER_CREDENTIALS_JSON: bindings.secret(),
      ANTHROPIC_API_KEY: bindings.secret(),
    },
  }),
});
