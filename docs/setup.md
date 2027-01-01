# Run Kickback

Use sandbox accounts and Node 24.21.0 (>=22.12 and <25 locally).

```powershell
npm ci
npm run env:init
# Edit .env: platform credentials, merchant IDs, APP_URL.
docker compose up -d --wait
npm run db:migrate
npm run seed:demo
npm run dev
```

The initializer preserves `.env` and generates encryption, job, authentication, and demo-password keys without printing them. Docker Postgres listens at `127.0.0.1:55432`. Set `APP_URL=http://localhost:3000` locally; pay and account APIs check the browser origin. Never commit secrets or rotate the master key without migrating identities and encrypted connections. Migrations commit individually under a database lock so PostgreSQL enum upgrades work both from an empty database and an existing installation.

## Merchant accounts and connection

Open `/sign-up` and complete Business → Connect → History → Program → Menu. The wizard saves your current step. New businesses start with checkout disabled. Partner consent redirects to PayPal; return parameters are hints, and integration status must confirm receivable payments, email, and checkout/refund scopes. Pending connections can be rechecked or completed by an onboarding webhook.

For your own REST app, enable checkout/refunds and Transaction Search. Paste the app credentials into the connection form; its secret is encrypted with a business-specific authentication tag. When Search is available, Kickback identifies the app's Merchant ID from its report. Otherwise paste the Merchant ID from that Business account's settings. A mismatched reported/pasted ID is rejected. The app's HTTPS webhook is registered or reused automatically; ten URLs is the provider limit.

Click **Read my sales history**. The job reads overlapping windows, resumes after interruptions, and shows recognized customers and unrecognized payments. Guest payments do not create customer profiles. Activate a preset, set limits, save the menu, and download the sign. Changing a locked slug is refused so existing signs remain valid.

The demo login is `demo@kickback.local`, with `DEMO_USER_PASSWORD` from your private environment. Seeding creates it once, links the three demo businesses, and preserves their existing settings and connections. Newly onboarded businesses use database connection records; merchant environment variables are seed/CLI configuration only.

## Email and optional sign-in

Configure `RESEND_API_KEY` and `EMAIL_FROM` with a [verified domain](https://resend.com/docs/dashboard/domains/introduction). Keep the key restricted to sending from that domain. Password reset, email verification, single-use sign-in links, and co-owner invitations become available when both are present. Invitations grant full owner access only to a signed-in user who has verified the invited inbox; links expire after seven days. Operational emails go only to merchant owners.

To enable PayPal sign-in, configure Log in with PayPal on the platform app with `${APP_URL}/api/auth/callback/paypal` as its exact return URL, name/email profile permissions, and the public privacy/terms URLs. Set `PAYPAL_LOGIN_ENABLED=true` after saving that configuration. This merchant login is separate from payment approval and partner consent. Email/password sign-in remains available when this option is disabled.

## Environment

| Variable                                                         | Purpose                                                                          |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `KICKBACK_ENV`                                                   | `sandbox`; live rejects demo tools and signature bypass                          |
| `DATABASE_URL`, `POSTGRES_PORT`                                  | Database connection/local port (55432)                                           |
| `APP_URL`                                                        | Browser origin, QR links, return URLs                                            |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`                       | Platform app credentials                                                         |
| `PAYPAL_PARTNER_ID`, `PAYPAL_BN_CODE`, `PAYPAL_WEBHOOK_ID`       | Platform merchant ID, attribution, registered listener                           |
| `MERCHANT_{ROSAS,SALON,BAKERY}_ID`                               | Sandbox merchant IDs for seed                                                    |
| `PAYPAL_CONNECTION_MODE`                                         | `partner` or `byo`                                                               |
| `MERCHANT_{ROSAS,SALON,BAKERY}_CONNECTION_MODE`                  | Per-merchant mode override                                                       |
| `MERCHANT_{ROSAS,SALON,BAKERY}_CLIENT_ID`, `..._CLIENT_SECRET`   | BYO credentials; secret encrypted in DB                                          |
| `MERCHANT_{ROSAS,SALON,BAKERY}_WEBHOOK_ID`                       | Optional merchant-owned listener registration, including partner mode            |
| `KICKBACK_MASTER_KEY`                                            | 32 random bytes in standard Base64; identity, encryption, tokens                 |
| `JOBS_BEARER`                                                    | At least 32 characters for operator APIs                                         |
| `PG_POOL_MAX`                                                    | Connections of a Node server, default 5                                          |
| `PAYPAL_RATE_PER_MIN`                                            | 1 to 40, default 40; burst 10                                                    |
| `KICKBACK_PAUSE_REWARDS`                                         | Global environment kill switch                                                   |
| `REWARD_SETTLE_IMMEDIATE`                                        | Default true; false leaves refunds to the sweep                                  |
| `DEMO_MODE`                                                      | Enables sandbox tools; ordinary pay routes stay available                        |
| `KICKBACK_ALLOW_UNVERIFIED_WEBHOOKS`                             | Local simulator override only; false hosted                                      |
| `PAYPAL_DEMO_VAULT_ID`, `MERCHANT_{ROSAS,SALON,BAKERY}_VAULT_ID` | Private saved sandbox wallet tokens                                              |
| `REMOTE_JOBS_BEARER`                                             | Hosted key for remote replay when different from local                           |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`                           | Optional AI configuration                                                        |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`                          | Authentication encryption/signing key and public origin; URL defaults to APP_URL |
| `DEMO_USER_PASSWORD`                                             | Required sandbox seed password; never printed or rotated by reseeding            |
| `PAYPAL_LOGIN_ENABLED`                                           | Exposes PayPal merchant sign-in after provider configuration                     |
| `RESEND_API_KEY`, `EMAIL_FROM`                                   | Optional verified sender for merchant authentication/operational email           |
| `TENANT_PURGE_HOURS`                                             | Default 48; a shorter value is sandbox-only for isolated deletion checks         |
| `RECONCILE_INTERVAL_HOURS`, `BACKFILL_DAYS`                      | Default 6-hour reconciliation and 90-day history                                 |
| `NEXT_PUBLIC_COCKPIT`                                            | `off` builds a copy without AG Studio, for public addresses                      |
| `NEXT_PUBLIC_AG_STUDIO_LICENSE_KEY`                              | Applicable Studio deployment license                                             |
| `PUBLIC_SANDBOX_TOOLS`                                           | Local diagnostics such as `/dev/pay-test`; false on any public deployment        |
| `DEMO_VIEWER_PASSWORD`                                           | Server-only password of the shared read-only visitor; generated, never shown     |
| `DEMO_PATHS_ENABLED`, `DEMO_RUNS_PER_DAY`                        | Show the paying demo paths; daily cap on live runs (default 30)                  |
| `DEMO_BUYER_CREDENTIALS_JSON`                                    | Published sandbox buyer logins shown on `/demo`, as `[{"email","password"}]`     |
| `PROTECTED_DEMO_SLUGS`, `ALLOW_DEMO_TENANT_PURGE`                | Demo shops that disconnect and purge refuse; a one-off operator override         |
| `AI_MAX_CALLS_GLOBAL_PER_DAY`, `AI_MAX_ANALYST_TURNS_GLOBAL_PER_DAY` | Platform-wide AI ceilings per UTC day (200 and 400)                          |
| `AI_MAX_VIEWER_TURNS_PER_IP_PER_DAY`, `AI_MAX_VIEWER_TURNS_PER_DAY` | Analyst turns for demo visitors, per network and in total (15 and 150)        |
| `BETTERSTACK_{JOBS,SOAK,RECONCILE}_HEARTBEAT_URL`, `STATUS_PAGE_URL` | Optional uptime heartbeats and the public uptime page link                    |

## PayPal setup

1. Create a sandbox Platform app in [Apps & Credentials](https://developer.paypal.com/dashboard/applications/sandbox). Copy credentials privately. “Save payment methods” is the Vault feature. Enable Transaction Search and Custom disputes / Disputes API. Connecting a merchant requests `READ_SELLER_DISPUTE` and `UPDATE_SELLER_DISPUTE` alongside payment/refund access; an older grant must be approved again to add those permissions. Subscribing to dispute events alone does not grant merchant access.
2. Create US Business merchants and US Personal buyers. Sign into checkout with the sandbox buyer credentials.
3. Populate merchant account IDs. In partner mode, approve Partner Referrals consent as each merchant and verify granted features. A seed row alone does not grant consent.
4. Migrate and seed, then open `/pay/rosas`. `/dev/pay-test` remains a separate gated diagnostic page.
5. Register the public HTTPS webhook listener:

```powershell
npm run webhook:register -- https://kickback.example.com
```

6. Set the returned `PAYPAL_WEBHOOK_ID`. Local/hosted listeners need separate registrations. Real deliveries must log `verification_status: SUCCESS`. Enable Negative Testing on the relevant sandbox business account before mock checks.
   If a merchant-owned app delivers events separately, run `npm run webhook:register -- https://kickback.example.com --merchant-owned rosas` with that app's credentials available locally. Set its returned registration ID as `MERCHANT_ROSAS_WEBHOOK_ID` locally and in the hosted environment, then rerun the seed. The optional merchant IDs work in partner mode too; reseeding preserves existing registration IDs and verified grant metadata. The listener verifies those IDs locally with PayPal's certificate; partner deployments need not upload merchant app secrets.
7. For replay, sign into the Developer dashboard with your regular developer account, open the REST app associated with the sandbox merchant, and enable **Features → Payment capabilities → Save payment methods → Save Changes**. Sandbox buyer/business passwords are used at `sandbox.paypal.com`, not for the Developer dashboard.
8. Obtain a merchant-specific saved wallet using the [Payment Method Tokens API](https://developer.paypal.com/api/payment-tokens/save-without-purchase/paypal/). In partner mode, create the `usage_type: MERCHANT` setup token with the platform credentials and that merchant's Auth-Assertion. The sandbox buyer approves the returned link; convert the approved setup token with the same merchant assertion. Store the payment token privately as `MERCHANT_ROSAS_VAULT_ID` (or the matching merchant variable). A token saved for the platform merchant is not interchangeable with a connected merchant's token. A feature checkbox or consent grant alone does not prove that the setup API is enabled; verify the actual setup response.

## Bring your own sandbox business

1. Create a free [PayPal developer account](https://developer.paypal.com/) and, under **Testing tools → Sandbox accounts**, a US **Business** account (and a US **Personal** buyer to pay with).
2. [Sign up](https://kickback.bhandari-varun3.workers.dev/sign-up) on Kickback, add your business and time zone, and choose **Connect with PayPal**. Sign in as your sandbox business account to grant consent; sandbox vetting is approved by default. Alternatively paste your own sandbox REST app credentials.
3. Activate a program, add a menu, then pay your own pay page with the sandbox buyer.
4. History import uses Transaction Search, which can lag up to three hours behind new sandbox payments.

AI features (the Analyst and the Program Designer) turn on after PayPal is connected; presets, backtests and the Cockpit's charts work before that.

## Demo operations

The hosted demo keeps a pool of sandbox buyers ready for the **Watch** and **Pay as a customer** paths. Operator endpoints need the job bearer and sandbox demo mode:

- `POST /api/admin/demo-buyers` with `{ "slot", "email", "purpose": "pay" | "watch", "published" }` registers a buyer; `GET` lists the pool without wallets.
- `POST /api/admin/demo-buyers/<slot>/setup` returns a link the buyer approves once (signed in to `sandbox.paypal.com` as that buyer); `POST /api/admin/demo-buyers/<slot>/finish` saves the approved wallet, encrypted.
- `POST /api/admin/demo/stage` runs one staging pass now (the hourly job does this too); `POST /api/admin/demo/pause` and `/resume` hide or show the paying paths without a deploy.

Staging records a buyer's earlier visits as labeled sandbox replay purchases dated after its last visit, never today, and only marks the buyer ready when Guard would pay its next visit instantly. `/status` shows how many buyers are ready.

## Put a copy online

The public demo runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/) with a [Neon](https://neon.com) Postgres database. A small copy fits Cloudflare's paid plan ($5 a month for all your projects together) and Neon's free plan. Any host that runs Node and Postgres also works: `npm run build`, `npm run start`, and `POST /api/jobs/run` once an hour.

1. Create a Postgres database, for example at Neon in `aws-us-east-1`. For another region, change `placement` in `cloudflare.config.ts` so that the app runs next to its database.
2. Create a Hyperdrive link to it with **query caching off**. With caching on, pages can show data that is a minute old.
3. Put the settings of the online copy in `.env.online`, which Git ignores: `APP_URL`, `DATABASE_URL`, `HYPERDRIVE_ID`, `CLOUDFLARE_ACCOUNT_ID`, new values for `KICKBACK_MASTER_KEY`, `BETTER_AUTH_SECRET`, `JOBS_BEARER` and `DEMO_VIEWER_PASSWORD`, the PayPal platform values, `KICKBACK_ENV=sandbox`, `DEMO_MODE=true` and, for the AI features, `ANTHROPIC_API_KEY`. `cloudflare.config.ts` sets low daily limits for AI calls; `AI_ENABLED=false` switches them off.
4. Run `npm run cloudflare:deploy`. It updates the database, builds the app without AG Studio, and uploads it with its secrets. Add `-- --dry-run` to build without uploading.
5. Run `npm run webhook:register -- <address>`, put the returned ID in `.env.online` as `PAYPAL_WEBHOOK_ID`, and deploy again.
6. Verify that `/api/health?deep=1` gives `ok: true` and `db: "ok"`.
7. Seed the demo shops from your computer with the same settings (`npm run seed:demo`), then load their sample history with `POST /api/jobs/seed-history` and `Authorization: Bearer <JOBS_BEARER>`.
8. Check a sandbox purchase, its refund, and the verified webhook on `/status`.

The timer in `worker/index.ts` runs the background jobs once an hour. That lets a free database sleep in between. Rewards do not wait for it: they are sent right after the payment, and the job only picks up what was interrupted.

## Program intelligence

Set `ANTHROPIC_API_KEY` in the private environment. Defaults are `ANTHROPIC_MODEL=claude-opus-5-5`, `AI_ENABLED=true`, `AI_EFFORT_DESIGNER=high`, and `AI_MAX_CALLS_PER_MERCHANT_PER_DAY=30`. The limit counts each structured generation attempt, including regeneration after invalid output. Setting `AI_ENABLED=false` leaves manual presets, template copy and deterministic reward review available.

Merchant dashboard → Settings → Your voice saves copy preferences. Edit program → Program Designer proposes three backtested rules. **Use this** fills an editable form; **Generate or regenerate copy** prepares six notes and public copy. Only **Activate program** publishes the reviewed rule and copy. **Rewards** lists Guard scores and owner review controls. Weekly suggestions remain pending until an owner approves them.

For sandbox design demonstrations, run `npm run seed:history -- --merchant rosas --category cafe --customers 150 --days 90`, or use the protected `POST /api/jobs/seed-history` endpoint with `{ "merchant": "rosas", "category": "cafe", "customers": 150, "days": 90 }`. Synthetic history is labeled, excluded from live reward eligibility and never refundable. Add `--clear` to the CLI (or `"clear": true` to the endpoint) to remove synthetic history before replacing it; real purchases remain intact. See [Program Designer, Guard and Scribe](ai.md) for validation, privacy and fallback behavior.

## Recovery and pause controls

`npm run pause -- rosas` / `npm run resume -- rosas` change the configured database's merchant switch; use `all` globally. Hosted equivalents are bearer-authenticated `POST /api/admin/merchants/rosas/pause` (or `resume`) and `/api/admin/rewards/pause` (or `resume`). An API request already accepted by PayPal can finish after a pause.

`POST /api/jobs/run` triggers recovery; `/api/jobs/purge` purges expired raw data. Sandbox-only `/api/jobs/inspect?merchant=rosas` returns minimized operator status. `/api/jobs/settle` supports refund mock/interrupted-result checks; adding `killProcess: true` with `interrupt: true` deliberately terminates the sandbox web process after an accepted refund result is discarded. Use it only during a controlled recovery check with no checkout in progress. `/api/jobs/replay-webhooks` replays already processed receipts. Every operator endpoint requires the bearer. There is no unauthenticated simulation API.

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run check:concurrency
npm run check:ledger
```

PGlite runs database unit tests; the concurrency and ledger checks use real Postgres. The ledger check exercises timestamp encoding, merging, and enqueue without provider calls. Before live use, establish provider approval, retention/consent decisions, and applicable deployment licenses. The current demo is sandbox-only.

## Progress links and reporting

PROGRESS_LINK_TTL_DAYS defaults to 365 and can be reduced. Signed progress links reveal a limited private summary; treat them as bearer credentials.

SENTRY_CSP_REPORT_URL is the optional HTTPS Security Header report URI from the Sentry project's Client Keys/Security Headers settings, not its SDK DSN. Configure it for the web build and redeploy. The app publishes a report-only policy and relays sanitized reports through /api/security/csp; query strings and snippets are stripped. Do not enforce the policy until browser reports have been reviewed.

Import the examples in postman/ into a public workspace only after checking that every shared value is a placeholder. Real credentials and session cookies stay local. See postman/README.md.
