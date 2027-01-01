import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "dotenv";
/**
 * Puts the app online at Cloudflare: updates the database, builds, uploads.
 * Everything it needs is in `.env.online`, which never leaves this computer
 * except as Cloudflare settings and secrets. Nothing in it is ever printed.
 */
const settings = parse(readFileSync(".env.online", "utf8")),
  needed = ["APP_URL", "DATABASE_URL", "HYPERDRIVE_ID", "CLOUDFLARE_ACCOUNT_ID", "KICKBACK_MASTER_KEY", "BETTER_AUTH_SECRET", "JOBS_BEARER", "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "NEXT_PUBLIC_PAYPAL_CLIENT_ID"],
  secrets = ["KICKBACK_MASTER_KEY", "BETTER_AUTH_SECRET", "JOBS_BEARER", "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "DEMO_VIEWER_PASSWORD", "DEMO_BUYER_CREDENTIALS_JSON", "ANTHROPIC_API_KEY"],
  open = ["APP_URL", "HYPERDRIVE_ID", "CLOUDFLARE_ACCOUNT_ID", "WORKER_NAME", "KICKBACK_ENV", "DEMO_MODE", "AI_ENABLED", "ANTHROPIC_MODEL", "AI_MAX_VIEWER_TURNS_PER_IP_PER_DAY", "AI_MAX_VIEWER_TURNS_PER_DAY", "AI_MAX_ANALYST_TURNS_GLOBAL_PER_DAY", "AI_MAX_CALLS_GLOBAL_PER_DAY", "AI_MAX_CALLS_PER_MERCHANT_PER_DAY", "PAYPAL_CONNECTION_MODE", "PAYPAL_PARTNER_ID", "PAYPAL_BN_CODE", "PAYPAL_WEBHOOK_ID", "NEXT_PUBLIC_PAYPAL_CLIENT_ID", "NEXT_PUBLIC_COCKPIT"],
  missing = needed.filter((name) => !settings[name]);
if (missing.length) throw new Error(`Missing in .env.online: ${missing.join(", ")}`);
const pick = (names) => Object.fromEntries(names.filter((name) => settings[name]).map((name) => [name, settings[name]])),
  // The local .env is for this computer only, so nothing of it may slip in.
  clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !secrets.includes(name) && !open.includes(name) && name !== "DATABASE_URL")),
  run = (args, env) => {
    const { status } = spawnSync(process.execPath, args, { stdio: "inherit", env: { ...clean, ...env } });
    if (status !== 0) throw new Error(`Stopped at: ${args.slice(0, 3).join(" ")}`);
  },
  folder = mkdtempSync(join(tmpdir(), "deploy-")),
  file = join(folder, "secrets.json"),
  dry = process.argv.includes("--dry-run");
try {
  if (!dry) run(["--import", "tsx", "scripts/migrate.ts"], { DATABASE_URL: settings.DATABASE_URL });
  writeFileSync(file, JSON.stringify(Object.fromEntries(secrets.map((name) => [name, settings[name] ?? ""]))), { mode: 0o600 });
  run(["node_modules/cf/bin/cf", "deploy", "--secrets-file", file, ...(dry ? ["--dry-run"] : [])], {
    NEXT_PUBLIC_COCKPIT: "off",
    ...pick(open),
    APP_COMMIT: execFileSync("git", ["rev-parse", "--short", "HEAD"]).toString().trim(),
  });
} finally {
  rmSync(folder, { recursive: true, force: true });
}
