# Cloudflare: Workers, D1, R2 and Better Auth

Al Rawda runs on **Cloudflare Workers** through the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare). **D1** stores Better Auth's users, sessions, sign-in tokens and rate limits, and **R2** stores private files. The local commands in this guide run against simulated D1 and R2. The production Worker and how to redeploy it are in [Deployment](#deployment).

## What is connected

| Area | Status |
| --- | --- |
| Teacher and family sign-in | **Server.** Better Auth email links with sessions in D1. The browser mirrors the signed-in adult into the existing UI state, so screens are unchanged. |
| Student classroom codes | **Browser fixture.** Codes, learners and enrollments are still in `localStorage`. Moving codes to the server first needs the learner and enrollment tables in D1. |
| Private files | **Server API** (`/api/v1/files`). Owner-only uploads, downloads and deletion in R2. Messages and Materials still keep their files in IndexedDB. Sharing between a family and a teacher needs the conversation and material tables first. |
| Domain data (enrollments, lessons, marks and so on) | **Browser fixture**, as before. [schema.sql](schema.sql) remains the PostgreSQL reference model and hasn't been ported to D1 (SQLite) yet. |

### Sign-in modes

The server decides the mode for every request (`src/server/auth.ts`):

| Mode | Where | Behavior |
| --- | --- | --- |
| `server` | A Worker (`npm run preview`, a deployment) or `npm run dev:cf` | Better Auth on D1. The fixture sign-in can't open the teacher or family area. |
| `demo` | A plain Node host: `npm run dev`, `npm start`, the temporary Vercel deployment | No Cloudflare bindings exist, so `/api/auth/sign-in/magic-link` and `/api/v1/files` answer `503`. The browser keeps the existing fixture sign-in from `/demo`. |
| `unavailable` | A Worker with missing or unsafe settings, or a Node host with `AUTH_MODE=server` | Auth answers `503`. It never falls back to the fixture sign-in. |

Bindings are only read through the synchronous `getCloudflareContext()`. The async form would start a Wrangler simulation inside any Node process that can import Wrangler, which would make `next start` or Vercel appear to have D1 and R2.

## Run it locally

**Requirements:** Node.js **22.19 or later** for Wrangler and the OpenNext build (`.nvmrc` pins 22). `npm run dev`, `npm run build` and `npm start` still work on Node 20.

```bash
nvm install                               # once: installs Node 22 from .nvmrc (your default stays as is)
nvm use                                   # in each new shell for this project
npm install
cp .dev.vars.example .dev.vars            # git-ignored
# Set BETTER_AUTH_SECRET in .dev.vars, e.g. the output of: openssl rand -base64 32
npm run db:migrate:local                  # Better Auth tables in local D1 (.wrangler/state)
npm run db:seed:local                     # sample teacher: teacher@alrawda.example
```

Then choose one:

- `npm run preview` builds with OpenNext and serves the real Worker in local workerd at **http://localhost:8787**. This is closest to production.
- `npm run dev:cf` runs `next dev` at **http://localhost:3000** with the same local D1 and R2, through Wrangler.

Sign in at `/family/sign-in` or `/sign-in?role=teacher`. With `AUTH_EMAIL_DELIVERY=log`, no email is sent: the terminal prints `[auth] Local family sign-in link for …: http://localhost:…/sign-in/verify?next=…#token=…`. Open that link in the same browser. That line is the local stand-in for an email inbox and the only place the token is written. Only requests that reach the server on a loopback host (`localhost`, `127.0.0.1` or `[::1]`) print a link. `next dev` reached over the network gets `503` instead. Any new email creates an empty family on first sign-in. `parent@example.com` matches the sample household in the browser fixture. Only teachers already in D1 receive teacher links.

**Don't run `npm run dev:cf` and `npm run preview` at the same time.** Both read and write the same local D1 and R2 files in `.wrangler/state`. `test:cf` reads links from one server's log, and it clears the shared `rateLimit` table. Stop one before starting the other. To start over, stop the server and delete `.wrangler/state`, then run the migration and seed again.

### Checks

```bash
npm run typecheck && npm run lint && npm run build     # unchanged project checks
npm start                                              # terminal 1: demo mode on :3000
npm run test:e2e                                       # terminal 2: fixture flows, as before

npm run preview > .wrangler/preview.log 2>&1           # terminal 1: server mode on :8787
CF_PREVIEW_LOG=.wrangler/preview.log npm run test:cf   # terminal 2: sign-in, sessions, R2, rate limits

npm run test:email                                     # production email sender, offline (mocked fetch, no email)
npm run test:dash                                      # dashboard ownership check, offline (dummy keys, mocked JWKS)
```

`test:cf` reads sign-in links from the log. It clears the local `rateLimit` rows (per-client, per-address and upload counters) before the run, after it and before the limit tests, because every local request shares one client bucket. Some tests make `DELETE /api/v1/session` fail in the browser to check that sign-out, code entry and handoff change nothing until revocation succeeds. The trusted-origin test expects `https://rawda-mocha.vercel.app` in `BETTER_AUTH_TRUSTED_ORIGINS`; set `CF_TRUSTED_ORIGIN` if you use another value. To run it against `npm run dev:cf`, set `BASE_URL=http://localhost:3000` and point `CF_PREVIEW_LOG` at that server's log.

## How sign-in works

1. The form posts `{email, metadata: {role, next}}` to `POST /api/auth/sign-in/magic-link`, **the only sign-in endpoint that is routed**. Apart from the dashboard ownership check `GET /api/auth/dash/validate` (see [Better Auth dashboard](#better-auth-dashboard)), every other `/api/auth/*` path answers `404`. The route accepts only an Origin from this deployment or from `BETTER_AUTH_TRUSTED_ORIGINS`, because Better Auth itself checks Origin only when cookies are present. Better Auth then applies the per-client limit: **20 requests per client per 15 minutes**, stored in D1 so every isolate shares it.
2. `sendMagicLink` refuses delivery with `503` when email can't be sent, before looking at the address. Next, it counts the address: **5 links per address per 15 minutes**, keyed by an HMAC of the address in the same `rateLimit` table. Extra requests get the same `200` and no email. Then it applies eligibility. A teacher link needs an existing user with role `teacher`. A family link is never sent to a teacher address. Ineligible requests also get the same `200` and no email. With `better-auth` delivery the email is sent after the response (see [Email delivery](#email-delivery)), so the response time doesn't depend on the address either.
3. The link is `/sign-in/verify?next=…#token=…`, with `next` limited to that role's area. **The token is in the fragment**, which browsers never send to a server. It stays out of request lines, server and proxy logs, and `Referer` headers. Tokens are stored as hashes and expire after 15 minutes. Better Auth's `GET /magic-link/verify` isn't routed. The landing page reads the fragment, removes it and any query token from the address bar and history, then posts the token to `POST /api/v1/auth/verify`. A mail scanner that opens the link can't use it, and a token pasted into the query string is ignored. Each token works once, and any earlier session in that browser is deleted.
4. The session cookie is `alr.session_token` (`__Secure-alr.session_token` over HTTPS). It is `HttpOnly`, `SameSite=Lax`, has a **12-hour absolute lifetime** with no sliding refresh, and is validated against D1 on every check.
5. `GET /api/v1/session` returns the mode and the signed-in adult. The teacher and family areas call it before rendering and update the browser state to match it.
6. **Revocation comes first.** Sign-out, a student code entry and the family-to-classroom handoff all wait for `DELETE /api/v1/session` to answer `204` before changing anything in the browser. The route deletes the session row named by the cookie, checks that it's gone, then expires the cookies. If D1 fails, it answers `503` and leaves the cookie in place. If the request fails or isn't `204`, the adult stays signed in. Sign-out shows a toast with **Try again**. Handoff and code entry show an error, and the classroom code isn't used up. On a demo host the route answers `204` at once (there are no server sessions). On a misconfigured Worker it only expires the cookies, because D1 isn't available.

User roles are server-assigned (`input: false`): new users are `family`. To make someone a teacher, see [Provision a teacher](#provision-a-teacher).

## Private files API

| Method and path | Result |
| --- | --- |
| `POST /api/v1/files` | Multipart field `file`, up to **10 MiB**. Returns `201` with `{id, name, mediaType, byteCount, uploadedAt}` |
| `GET /api/v1/files` | The caller's files, newest first, up to 100 with no pagination (the quota keeps a full list under that) |
| `GET /api/v1/files/:id` | Download, sent as `attachment` with `nosniff`, `private, no-store` and a sandbox CSP |
| `DELETE /api/v1/files/:id` | `204` |

- **Who:** any signed-in adult. Signed-out requests get `401`. Students have no server session yet.
- **Isolation:** objects live at `users/<userId>/<uuid>`, and the key is always built from the session. Another user's file ID returns `404`, and the stored owner is checked as well.
- **Types:** PNG, JPEG, GIF, WebP, HEIC/HEIF, PDF, plain text, DOCX, PPTX and XLSX. The file's extension must match its leading bytes. The browser's MIME type is ignored.
- **CSRF:** uploads and deletes need an Origin header from this deployment. Trusted origins don't count.
- **Per-account limits:** **50 files and 100 MiB** stored (`409 storage_quota_exceeded`), and **15 upload attempts per 15 minutes** (`429` with `Retry-After`). The quota is checked against an R2 listing of the account's folder, not reserved, so two uploads racing at the limit can both succeed.
- **Not done yet:** a malware scan or quarantine step, sharing with another account, pagination, and an atomic byte quota tracked in the database. The [backend spec](backend-spec.md#private-upload-and-download-protocol) requires them before files from families reach teachers.

The bucket must stay private: don't enable an `r2.dev` URL or attach a public custom domain to it.

## Settings

| Name | Where | Purpose |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | `.dev.vars` locally. Deployed: `npx wrangler secret put BETTER_AUTH_SECRET` | 32 or more random characters. Declared in `secrets.required`, so a deploy without it fails |
| `BETTER_AUTH_URL` | `.dev.vars` / `vars` in `wrangler.jsonc` | Canonical origin, `https` outside localhost. Empty means `unavailable` |
| `BETTER_AUTH_ALLOWED_HOSTS` | same | Other hosts this Worker answers on, e.g. `localhost:8787`, or a `workers.dev` host beside a custom domain |
| `BETTER_AUTH_TRUSTED_ORIGINS` | same | Extra exact `https` origins allowed to request sign-in links (`POST /api/auth/sign-in/magic-link` only). Wildcards and paths are refused. Locally this holds the temporary Vercel URL; see below. Keep it empty when deployed |
| `AUTH_EMAIL_DELIVERY` | same | `log` is local only. It's refused unless the canonical origin and allowed hosts are loopback, and each request must also arrive on a loopback host. `better-auth` sends real email (deployed Workers, see [Email delivery](#email-delivery)) and is refused unless `BETTER_AUTH_URL` is `https` and `BETTER_AUTH_API_KEY` is set. `none` makes sign-in requests answer `503` |
| `BETTER_AUTH_API_KEY` | Deployed only: `npx wrangler secret put BETTER_AUTH_API_KEY` | Better Auth Infrastructure key for `better-auth` delivery and the [dashboard ownership check](#better-auth-dashboard). Read from the Worker secret only, never from `.env*`, `process.env` or `vars`. Sign-in doesn't need it for `log` or `none`. Without it the ownership check answers `503` |
| `NEXTJS_ENV` | `.dev.vars` | Which `.env.*` files Next.js loads inside a local Worker |
| `AUTH_MODE` | Node hosts only (`.env.example`) | `server` disables the fixture sign-in on a host without bindings |

**Keep secrets out of `.env*` files.** OpenNext copies `.env`, `.env.local`, `.env.production` and `.env.production.local` into the Worker bundle (`.open-next/cloudflare/next-env.mjs`). `npm run deploy` and `npm run upload` run `scripts/check-env-files.mjs` first. That check stops the build when those files contain a secret-looking key, and prints key names only. `npm run preview` only warns. The app never reads `BETTER_AUTH_API_KEY` from `.env*`; if your `.env` holds it, store it as the Worker secret (below), then remove it from `.env` or build from a copy without `.env*` files. Otherwise the deploy check refuses to build, and a local `npm run preview` copies it into `.open-next/`.

## The temporary Vercel URL

`https://rawda-mocha.vercel.app` builds with `next build` and runs on Vercel's Node runtime. It has no D1 or R2 bindings, so it runs in `demo` mode:

- The public site and the fixture walkthrough work as before.
- `/api/auth/*`, `/api/v1/session` (mode only) and `/api/v1/files` answer `503` or `demo`. Server sign-in and file storage can't run there.
- Set `AUTH_MODE=server` in Vercel to hide the fixture sign-in there as well.

**In the local Better Auth setup**, `.dev.vars.example` (and your `.dev.vars`) lists `https://rawda-mocha.vercel.app` as the one trusted origin while Better Auth is being set up. It's an exact match: `http://`, other `*.vercel.app` hosts and lookalikes such as `https://rawda-mocha.vercel.app.evil.example` are refused. What it allows and doesn't:

- Allowed: a request with `Origin: https://rawda-mocha.vercel.app` may ask the local server for a sign-in link.
- No CORS headers are sent, so a page on Vercel can't read the response or send a JSON request from the browser (the preflight isn't answered). The Vercel build calls its own `/api` routes, which answer `503` there.
- Links still point at `localhost`. The origin isn't an allowed host, so a forged `X-Forwarded-Host` can't move links or cookies to it.
- It can't exchange tokens (`/api/v1/auth/verify`), read or end sessions (`/api/v1/session`) or use files (`/api/v1/files`). Those accept only this deployment's own origins. Session cookies belong to `localhost` and are never sent to Vercel.
- Vercel still has no database, sessions or file storage.

**Remove it before deploying.** `wrangler.jsonc` keeps `BETTER_AUTH_TRUSTED_ORIGINS` empty, and `.dev.vars` is never deployed.

Sign-in itself needs no external setup. From `@better-auth/infra`, only the email sender (see [Email delivery](#email-delivery)) and the `dash()` plugin's ownership check (see [Better Auth dashboard](#better-auth-dashboard)) are used. The dashboard's admin endpoints, event tracking and analytics aren't installed.

## Better Auth dashboard

When the Better Auth dashboard connects this project, it verifies ownership with `GET https://al-rawda.al-rawda.workers.dev/api/auth/dash/validate`. That is the official `dash()` plugin's `/dash/validate` endpoint (`src/server/dash-validate.ts`, routed by `src/app/api/auth/dash/validate/route.ts`).

- **What it checks:** the dashboard's `Authorization: Bearer <JWT>`. The plugin verifies the signature against `https://dash.better-auth.com/api/auth/jwks` (fetched with the key, cached 15 minutes), requires the token to be at most 5 minutes old, and requires its `apiKeyHash` claim to equal the SHA-256 of the `BETTER_AUTH_API_KEY` Worker secret. Success is `200 {"valid":true}`. A missing, malformed, foreign, expired or mismatched token gets the plugin's `401 {"message":"Invalid API key"}`. Without the secret, or with sign-in misconfigured, the route answers `503`. It never succeeds without the key.
- **What is mounted:** only that endpoint, on a separate Better Auth instance with no database (D1 is never touched), a random per-isolate secret (it can't read or mint session cookies), telemetry off and an in-memory limit of 30 requests per minute per client. None of `dash()`'s other endpoints (config, users, sessions, impersonation, organizations, audit logs, adapter access), its event-tracking hooks or its `init` are included, so `/api/auth/dash/config` and the rest answer `404` and nothing is reported to the dashboard. Only `GET` is accepted (`POST` and `HEAD` answer `405`). There is no Origin check: the dashboard calls it server to server.
- **Limits:** ownership verification is the only dashboard feature this deployment supports. User lists, analytics, events and admin actions in the dashboard won't work. Adding them means installing more of `dash()` and exposing user data to the dashboard, which needs a separate decision.

## Email delivery

With `AUTH_EMAIL_DELIVERY=better-auth`, sign-in links are emailed through Better Auth Infrastructure with `sendEmail` from `@better-auth/infra/email` and its `magic-link` template (`src/server/email.ts`).

- **What is sent:** to `https://dash.better-auth.com/api/v1/email/send`, the recipient address and the variables `magicLink` (`https://<this origin>/sign-in/verify?next=…#token=…`), `userEmail`, `appName` and `expirationMinutes` (`15`). The API origin is fixed in code. No client IP is sent: the library adds one only from the `dash()` plugin's request data.
- **The key:** passed explicitly from the `BETTER_AUTH_API_KEY` Worker secret. The library's own fallback to `process.env.BETTER_AUTH_API_KEY` and `BETTER_AUTH_API_URL` is never reached: a missing or malformed key (16 to 512 characters, no spaces) makes auth `unavailable` (`503`), and the log names the setting, never its value.
- **Links:** only to this deployment's own `https` origins (`BETTER_AUTH_URL` and `BETTER_AUTH_ALLOWED_HOSTS`). The token stays in the fragment as in `log` mode, so the landing page and `POST /api/v1/auth/verify` are unchanged. In the dashboard, keep the `magic-link` template's link exactly `magicLink`, and keep link click tracking off for it: a tracking redirect would carry the whole link, token included, through a third-party URL.
- **Timing and failures:** the send runs after the response (`ctx.waitUntil`), so every accepted request gets the same `200` in about the same time. If the API fails or times out (5 seconds), the Worker logs `[auth] A family sign-in email wasn't sent: <reason>` with the address, link, token and key removed. Nothing is retried; the person can resend from the form. Throttling and eligibility run first, exactly as in `log` mode.

**Set it up** (deployed Worker only; `better-auth` can't run on `http://localhost`):

1. Create a production API key in the Better Auth dashboard, and check the `magic-link` email template there.
2. `npx wrangler secret put BETTER_AUTH_API_KEY` and paste the key at the prompt. Don't pass it as a command-line argument (shell history) and don't put it in `wrangler.jsonc` `vars`, `.dev.vars` or any `.env*` file.
3. Set `vars.AUTH_EMAIL_DELIVERY` to `"better-auth"` in `wrangler.jsonc`, with `vars.BETTER_AUTH_URL` on `https`. Optionally add `BETTER_AUTH_API_KEY` to `secrets.required` so a deploy without it fails, then run `npm run cf-typegen`. A secret set with `wrangler secret put` stays bound across deploys either way.
4. Deploy, then request a link on the deployed URL for an address you control.

To rotate the key, `wrangler secret put` the new one (the Worker picks it up on its next start), then revoke the old key in the dashboard.

<a id="deploy-later"></a>

## Deployment

The Worker `al-rawda` is live at **https://al-rawda.al-rawda.workers.dev**. It was first deployed on 2026-12-13. The current version is `ca1b2811-7de7-4499-8289-10a1aa3c04a8` (2026-12-13), which added the [dashboard ownership check](#better-auth-dashboard) and the `BETTER_AUTH_API_KEY` secret.

| Resource | State |
| --- | --- |
| D1 `al-rawda` (`DB`) | `93b46a74-b97c-469f-82c7-05ee372fe775` in APAC, recorded in `wrangler.jsonc`. `0001_better_auth.sql` is applied remotely |
| R2 `al-rawda-files` (`FILES`) | Private: no `r2.dev` URL and no custom domain. Anonymous `/api/v1/files` requests answer `401` |
| `BETTER_AUTH_SECRET` | Worker secret, set once. Wrangler keeps it bound across deploys |
| `BETTER_AUTH_API_KEY` | Worker secret, set on 2026-12-13 with the deploy of `ca1b2811` (`--secrets-file`). The production key, used for the [dashboard ownership check](#better-auth-dashboard) |
| `vars` | As in `wrangler.jsonc`: `BETTER_AUTH_URL` is the `workers.dev` origin, allowed hosts and trusted origins are empty, and `AUTH_EMAIL_DELIVERY` is `none` |
| Email | **Off.** Sign-in link requests answer `503`. The key is bound, but `AUTH_EMAIL_DELIVERY` stays `none`: the Better Auth email template API answered `401 Invalid API key` for a key tried earlier on 2026-12-13, possibly because the project wasn't verified yet. Turn email on only after the check below passes |

**Redeploy** after code or config changes:

1. Reuse what exists. Don't run `d1 create` or `r2 bucket create` again, and don't remove `database_id` from `wrangler.jsonc`. Don't `wrangler secret put BETTER_AUTH_SECRET` again either: a new value ends every session.
2. Build from a copy without `.env*` or `.dev.vars` files. OpenNext bundles `.env*` into the Worker, and `npm run deploy` refuses to build while `.env` defines `BETTER_AUTH_API_KEY`:
   ```bash
   D=$(mktemp -d) && git ls-files -z -co --exclude-standard | tar --null -T - -cf - | tar -xf - -C "$D"
   cd "$D" && npm ci && npm run deploy
   ```
   The copy holds tracked files and untracked files that aren't ignored, so uncommitted changes are included. The build and `node_modules` need about 2 GB of free space. Wrangler warns `Missing required secrets: BETTER_AUTH_SECRET`. That is a local check; the deployed secret stays bound.
3. Apply new files in `migrations/` with `npm run db:migrate:remote` before deploying code that needs them.
4. Check the result. `npx wrangler secret list` should still list `BETTER_AUTH_SECRET` and `BETTER_AUTH_API_KEY`, and `npx wrangler versions view <id>` should show `DB`, `FILES`, `IMAGES` and `WORKER_SELF_REFERENCE`. `GET /api/v1/session` should answer `{"mode":"server","delivery":"none",…}`, an anonymous `GET /api/v1/files` should answer `401`, `GET /api/auth/dash/validate` without a token should answer `401 {"message":"Invalid API key"}`, and `GET /api/auth/dash/config` should answer `404`.

To set or replace a secret during a deploy, write it to a JSON file with mode `0600` outside the build copy (JSON, because Wrangler expands `$VAR` in dotenv files), then run `npx opennextjs-cloudflare deploy -- --secrets-file <file>` with no variable of the same name in the shell environment (it would override the file), and delete the file. Secrets left out of the file stay bound. Don't add `--message` with shell characters such as parentheses: OpenNext runs Wrangler through `/bin/sh`.

**Keep email off until the key works.** Before setting `AUTH_EMAIL_DELIVERY` to `"better-auth"`, check the key: `GET https://dash.better-auth.com/api/v1/email/templates` with `Authorization: Bearer <key>` must answer `200`. Send the request from a script that reads the key from a file, so it doesn't end up in shell history. Then follow steps 2 to 4 of [Email delivery](#email-delivery).

### First-time setup

Reference for a new account or a second environment. These steps are already done for the live Worker; running them again would create a second database and bucket.

1. **Prerequisites.** Sign-in links need [email delivery](#email-delivery) (`better-auth`). With `AUTH_EMAIL_DELIVERY=none` a deployed Worker answers `503` to sign-in requests. Also move secrets out of `.env*` files, and keep `BETTER_AUTH_TRUSTED_ORIGINS` empty (no Vercel origin).
2. `npx wrangler login`, or set `CLOUDFLARE_API_TOKEN` for an account-owned token with Workers, D1 and R2 edit rights.
3. Create the resources and record their IDs:
   ```bash
   npx wrangler d1 create al-rawda               # copy database_id into wrangler.jsonc (d1_databases[0])
   npx wrangler r2 bucket create al-rawda-files  # keep it private
   npm run db:migrate:remote                     # Better Auth tables in the remote D1
   ```
   Alternatively, the first `wrangler deploy` provisions both resources and writes the D1 ID back to `wrangler.jsonc`. Then run `npm run db:migrate:remote` immediately: until the migration runs, auth fails because the tables are missing.
4. In `wrangler.jsonc`, set `vars.BETTER_AUTH_URL` to the production origin, for example `https://al-rawda.<subdomain>.workers.dev` or a custom domain. Set `vars.AUTH_EMAIL_DELIVERY` to `"better-auth"`. Commit these values; they aren't secret.
5. `npx wrangler secret put BETTER_AUTH_SECRET`. Use a new value, not the local one. If the Worker doesn't exist yet, Wrangler offers to create it. Then `npx wrangler secret put BETTER_AUTH_API_KEY` (see [Email delivery](#email-delivery)).
6. `npm run deploy`. Image resizing uses the `IMAGES` binding (Cloudflare Images). Check that Images is available on the account; without the binding, `next/image` serves original files.
7. [Provision the teachers](#provision-a-teacher), then sign in once on the deployed URL.

`npm run upload` uploads a version without deploying it, so you can test it with a preview URL first. The Worker bundle is about 2.2 MiB gzipped (2,253 KiB in `wrangler deploy --dry-run` for `ca1b2811`), within the 3 MB Free-plan limit. The `dash()` plugin added about 0.1 MiB.

### Provision a teacher

Teachers can't sign themselves up. Add or promote one with an operator command. Use `--local` for the local database:

```bash
npx wrangler d1 execute DB --remote --command "INSERT INTO \"user\" (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES (lower(hex(randomblob(16))), 'Teacher Name', 'teacher@school.example', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'teacher') ON CONFLICT(email) DO UPDATE SET role = 'teacher'"
```

To remove access, set `role = 'family'` and delete that user's rows from `session`.

### Schema changes

`npm run auth:schema` prints the SQL Better Auth expects for `src/server/auth-schema.ts`, compiled against Node's built-in SQLite. Better Auth's CLI can't reach D1. After changing auth options that affect the schema, run it with `-- --db <copy of the local D1 file>` to print only what's missing. Save the result as the next numbered file in `migrations/`, then apply it locally and remotely. The local D1 file is the `.sqlite` file under `.wrangler/state/v3/d1/`.

## Known gaps

- **Node.js middleware.** Next 16's `proxy.ts` always runs as Node.js middleware, which OpenNext supports only experimentally. It's limited to cookie-presence redirects. Every page guard and API route validates the session itself.
- **Timing and delivery.** Ineligible and over-limit sign-in requests skip delivery, and `better-auth` sends in the background (`waitUntil`) so the response time doesn't reveal which addresses have accounts. The D1 lookups before it still run for every request. Sending is best-effort: a failed send is logged, not retried or queued.
- **Rate limits.** Per client and per address for links, and per account for uploads, all as fixed windows in D1's `rateLimit` table. Better Auth cleans that table up itself: whenever one of its own windows resets, it deletes every row older than its longest window (15 minutes). Our counters keep the start of their window in that column, so every window must be 15 minutes or less. `countRequest` refuses longer ones, which is why uploads are limited per 15 minutes, not per hour. There is no device limit or operator alert yet. Locally every request shares one client bucket.
- **Earlier links stay valid.** Asking for a new link doesn't cancel earlier unused ones. Each stays valid until it's used or its 15 minutes pass, and the per-address limit caps how many can exist (5 per 15 minutes). The spec asks for a reissue to invalidate earlier credentials, which needs a change to Better Auth's magic-link flow.
- **Quotas and listing.** The file quota is a best-effort check against R2, not a reservation, and listing has no pagination. Both move to the database once assets are tracked there.
- **Revocation on a misconfigured Worker.** Without D1, sign-out can only expire the cookies. The session row stays valid until its 12-hour expiry, though no browser holds it any more.
- **Audit.** `npm audit` reports a moderate advisory in `terser`, pulled in by OpenNext's build tooling. It runs at build time only. The suggested fix downgrades OpenNext, so it isn't applied.
