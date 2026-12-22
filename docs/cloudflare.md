# Cloudflare setup

Use Node 22.19 or later. Plain Node runs the browser demo. Use the Worker for real authentication and private materials.

## Run it locally

Copy `.dev.vars.example` to `.dev.vars` if it does not exist. Generate a secret with `openssl rand -base64 32`.
The existing BETTER_AUTH_SECRET, BETTER_AUTH_URL and BETTER_AUTH_ALLOWED_HOSTS binding names remain compatible with deployed settings. The application handles authentication itself.

```sh
npm ci
npm run db:migrate:local
npm run db:seed:local
npm run dev:cf
```

Open http://localhost:3000/family/sign-in for email sign-in. The server selects the workspace from the verified address.
With AUTH_EMAIL_DELIVERY=log the terminal prints the code on localhost. Use parent@example.com and teacher@alrawda.example for the seeded accounts.
Families choose **Create account** on first use. Teachers cannot create an account: the TEACHER_EMAIL address sets its first password with **Forgot password?**. Enter and confirm a password with at least 8 characters, one uppercase letter and one special character, then verify the email address with the emailed code. Returning adults sign in with email and password. **Forgot password?** verifies a fresh OTP before showing the new password fields. The server exchanges the code for a single-use reset token valid for 10 minutes. Resetting revokes old sessions and classroom codes.
The server creates a family on first verification. Only the address in TEACHER_EMAIL can receive a teacher code.
Codes are keyed by address and role, expire after ten minutes and allow five incorrect guesses. Sending another code replaces the previous one.
A session lasts 12 hours. Handoff replaces it with a learner-scoped cookie.

## Deployment

1. Verify the DB and FILES bindings in wrangler.jsonc. Keep al-rawda-files private. Set BETTER_AUTH_URL to the public HTTPS origin and list any other app hosts in BETTER_AUTH_ALLOWED_HOSTS.
2. Apply migrations with `npm run db:migrate:remote` before deploying. Migration 0002 adds sessions, OTPs, classroom codes, materials and file records. Migration 0003 stores teacher-created cohorts. Migration 0004 stores everything else: enrollments, lessons, stories, practices, work, marks, attendance, reports and messages. Old sessions require a new sign-in.
3. Set each secret using `npx wrangler secret put NAME`. Keep all credentials out of .env files because OpenNext packages them. Run `node scripts/check-env-files.mjs` before building.
4. Set AUTH_EMAIL_DELIVERY=smtp in wrangler.jsonc and configure the credentials below. Deploy using `npm run deploy`. Set TEACHER_EMAIL as a Worker secret before deployment. Never seed the production database with sample accounts.

| Setting | Purpose |
|---|---|
| BETTER_AUTH_SECRET | Random server secret of at least 32 characters |
| SMTP_HOST, SMTP_PORT | SMTP submission over TLS on 465 (default) or required STARTTLS on 587 |
| SMTP_USER, SMTP_PASSWORD, SMTP_FROM | SMTP login, password and verified sender |
| MUX_TOKEN_ID, MUX_TOKEN_SECRET | Video read/write token for asset lookup and deletion |
| MUX_UPLOAD_TOKEN_ID, MUX_UPLOAD_TOKEN_SECRET | Video read/write token for direct uploads, status and cancellation. Use the same environment as the asset token and signing key. If both are omitted, uploads use the asset token. |
| MUX_SIGNING_KEY_ID, MUX_SIGNING_PRIVATE_KEY | Mux signing key ID and base64-encoded PEM from the same environment |

If the token cannot create signing keys, use the Mux dashboard to create one. [Mux signed playback](https://www.mux.com/docs/guides/secure-video-playback) describes the key format.

### Provision a teacher

Set TEACHER_EMAIL to one address in .dev.vars locally and with `npx wrangler secret put TEACHER_EMAIL` on the Worker.
The teacher must verify that mailbox with an OTP. An unset value disables teacher sign-in.
Changing the address invalidates teacher access for the previous address, even if an old D1 row still says teacher.
The SMTP sender and teacher login are configured independently. For local tests with a custom address, set CF_TEST_TEACHER to match TEACHER_EMAIL and use log delivery.

## Teacher materials

Each teacher can publish up to ten files per material, 25 MiB each. The files endpoint validates non-video files and stores them under materials/ in R2.
For MP4, MOV and WebM, the authenticated teacher requests an origin-restricted Mux upload URL and the browser sends the file directly to Mux. The app checks the declared size and extension. Mux processes the video. Keep upload URLs private.
The on-site player checks processing status on demand and receives signed playback, thumbnail and storyboard tokens valid for two hours when ready. Withdrawal stops new links and requests deletion from R2 and Mux.
If processing fails, replace the video. If a save is interrupted, check for unattached files in material_files and reconcile them against R2 and Mux.

Who can open a material is worked out on each request from confirmed enrollments and published lessons in D1.

## Records

`GET /api/v1/state` returns only what the signed-in person may see: the teacher sees everything, a family its own children, a student their own classroom. `POST /api/v1/state` runs one named command (`{name, args}`). `src/server/commands.ts` lists each command, who may run it and the shape of its arguments. The rules themselves are in `src/lib/commands.ts`, which the browser demo shares.
Rows carry a version, so two people saving at the same time can't overwrite each other or overbook a group. The server retries, then asks the person to try again.
A new deployment starts empty. Create a cohort first, then lessons. Type bank details in Messages; none are stored in the code.

## Private files API

| Method and path | Result |
| --- | --- |
| `POST /api/v1/files` | Multipart field `file`, up to **10 MiB**. Returns `201` with `{id, name, mediaType, byteCount, uploadedAt}` |
| `GET /api/v1/files` | The caller's files, newest first, up to 100 with no pagination (the quota keeps a full list under that) |
| `GET /api/v1/files/:id` | Download, sent as `attachment` with `nosniff`, `private, no-store` and a sandbox CSP |
| `DELETE /api/v1/files/:id` | `204` |

- **Who:** any signed-in adult. Signed-out requests get `401`. Students can upload audio recordings only.
- **Isolation:** objects live at `users/<userId>/<uuid>`, and the key is always built from the session. Another user's file ID returns `404` unless the file was sent to them in a message or handed in with work. A sent file can no longer be deleted (`409`).
- **Types:** PNG, JPEG, GIF, WebP, HEIC/HEIF, PDF, plain text, DOCX, PPTX and XLSX. The file's extension must match its leading bytes. The browser's MIME type is ignored.
- **CSRF:** uploads and deletes need an Origin header from this deployment. Trusted origins don't count.
- **Per-account limits:** **50 files and 100 MiB** stored, more for the teacher (`409 storage_quota_exceeded`), and **15 upload attempts per 15 minutes** (`429` with `Retry-After`). The quota is checked against an R2 listing of the account's folder, not reserved, so two uploads racing at the limit can both succeed.
- **Not done yet:** a malware scan or quarantine step, pagination, and an atomic byte quota tracked in the database. The [backend spec](backend-spec.md#private-upload-and-download-protocol) asks for them. Until then, treat files from families like any email attachment.

The bucket must stay private: don't enable an `r2.dev` URL or attach a public custom domain to it.

## Checks

Run `npm run test:providers` offline. For browser tests use a separate local preview with AUTH_EMAIL_DELIVERY=log.
The test suite resets local rate limits. Protect the log because it contains local sign-in codes.

```sh
npm run preview > .wrangler/preview.log 2>&1
# In another terminal
CF_PREVIEW_LOG=.wrangler/preview.log npm run test:cf
```

### GitHub deployment

The Cloudflare production workflow builds pushes to main. Add CLOUDFLARE_API_TOKEN as a GitHub Actions repository secret scoped to this account for Worker deployment. Without the token the workflow reports a build-only warning. After adding it, use Run workflow on main or push a new commit. Keep SMTP and Mux credentials in Cloudflare Worker secrets. Apply any new D1 migrations before releasing dependent code.
