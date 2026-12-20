# Al Rawda

Arabic and Qur’an for young learners (ages 8–12): public site, family area, classroom and teacher workspace.
Next.js 16 (App Router) · Tailwind v4 · shadcn/ui-style components on Radix · React Hook Form + Zod.

**Implementation status.** The app targets **Cloudflare Workers** (OpenNext), with **D1** and **Better Auth**
for teacher and family sign-in and **R2** for private files. That stack runs and is tested locally; it hasn't been
deployed yet. Classroom codes and the classroom, grades, attendance, messages and materials data still use browser
fixtures (`localStorage`, key `alrawda:state`). Use sample data only until the rest of the API is connected.
See [Cloudflare](docs/cloudflare.md) for what is connected, local setup and deployment.

## Production backend specification

- [Backend specification](docs/backend-spec.md) covers the API, role permissions, enrollment, classroom workflows and error handling.
- [Parent–teacher messages and payment verification](docs/backend-spec.md#parent-teacher-chat-and-payment-verification) and [shared teaching materials](docs/backend-spec.md#shared-teaching-materials) include permissions, upload policies and recovery flows.
- [Database schema and persistence](docs/database-schema.md) explains relationships, indexes, transactions, backups and recovery.
- [PostgreSQL 16 schema](docs/schema.sql) and [constraint checks](docs/schema-checks.sql) can be run in a disposable database using the [verification steps](docs/database-schema.md#verification).

## Run

```bash
npm install
npm run build
npm start            # http://localhost:3000
# or: npm run dev
```

These run on Node 20 or later without Cloudflare bindings, as on the temporary Vercel deployment. Sign-in then uses
the demo flow below.

To run the Worker with local D1, R2 and Better Auth (Node 22.19 or later):

```bash
cp .dev.vars.example .dev.vars     # then set BETTER_AUTH_SECRET
npm run db:migrate:local
npm run db:seed:local              # adds the sample teacher to local D1
npm run preview                    # http://localhost:8787, or: npm run dev:cf on :3000
```

Deployment (`npm run deploy`) is described in [docs/cloudflare.md](docs/cloudflare.md#deploy-later).

## Demo access

Open **/demo** (“Demo access” in the site footer) for credentials, guided flows, sign out,
“make the next save fail”, an expired-link example, and **Reset demo data**.

| Role | How to enter |
| --- | --- |
| Teacher | Sign in → Teacher → `teacher@alrawda.example` → **Open sign-in link (demo)** |
| Family | Sign in → Student → “Manage family enrollment”, or `/family/sign-in` → `parent@example.com` → **Open sign-in link (demo)**. Any other email creates a new family. |
| Student | A parent creates a classroom code in the family area (or use **Issue a code for …** on the Student sign-in), then enter it. Codes are single use and expire in 30 minutes. |

On the Worker (`npm run preview` or `npm run dev:cf`), teacher and family sign-in use real Better Auth email links.
Locally the terminal prints each link instead of sending email. A deployed Worker emails it through Better Auth
Infrastructure (`AUTH_EMAIL_DELIVERY=better-auth`). The teacher address must exist in D1 (`npm run db:seed:local`).
The `/demo` shortcuts can't open the teacher or family area there.

Seeded situations: Amina is confirmed (practice in progress, an assignment to submit); Idris is pending
until the teacher confirms him in **Enrollments**; Zayd has work waiting in **Reviews**. Both have two weeks
of marks, a published week 1 report and class registers (Zayd was late once and missed one class).
**Start the next class now** on `/demo` unlocks Join class immediately. In **Messages**, Idris’s parent has an
unread reply with the bank details and Hana’s family is waiting for the teacher. Two materials are shared: word cards
for the whole of group A and a vowels sheet for one Qur’an class.

What each role sees:

- **Student**: Schedule with the next class and a **Join class** button (it unlocks 10 minutes before the start
  and opens the class’s Google Meet link in a new tab; the link itself is never shown), attendance, and
  Grades (weekly reports, marks history with a chart, skills), and Materials shared with their group or classes.
- **Teacher**: a Google Meet link per class (or for every upcoming class in a subject), **Attendance** (a register
  for each class, pre-filled from Join class, and an overview grid), a gradebook, marks entry and weekly reports,
  **Messages** (one conversation per enrollment: share bank details, review payment screenshots, confirm payment) and
  **Materials** (upload once, share with whole cohorts and/or single classes).
- **Family**: Schedule, Grades and Attendance for each child, and Messages with the teacher about payment, with
  screenshots and files.
State persists across refresh, per learner, and syncs between tabs. Role switching keeps the data.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
npx playwright install chromium   # once
npm start &                       # tests expect a running server (BASE_URL overrides http://localhost:3000)
npm run test:e2e
```

The e2e suite (`e2e/`) covers enrollment confirmation unlocking the classroom, role and entry gates on direct
links, Arabic practice with resume and hint tracking, the assignment and feedback lifecycle (including the
homework mark it creates), taking a class register and the student seeing it, payment proof in Messages and teacher
confirmation, sharing a material with one class, stories
(missing, future, offline and narration errors, URL filters, duplicate-date recovery), plus overflow at
320/390/768/1440, keyboard focus, reduced motion and axe checks.

`npm run test:cf` (`e2e-cloudflare/`) runs against the local Worker. It covers:

- email-link sign-in, with the token kept in the link's fragment
- session persistence
- revocation that must succeed before sign-out, code entry or handoff, including when it fails
- teacher eligibility and the temporary trusted origin
- R2 file access control, upload validation, quotas and rate limits

`npm run test:email` checks the production email sender offline, against a mocked `fetch` (no email is sent).
`npm run test:dash` checks the Better Auth dashboard ownership check (`GET /api/auth/dash/validate`) offline, with
dummy keys and a mocked JWKS.

See [docs/cloudflare.md](docs/cloudflare.md#checks).

## Notes

- The hero photo (`public/images/hero-classroom.png`) is AI-generated for this project and shows no real person.
- Grades: each subject is a weighted average of its categories (see `CATEGORY_WEIGHTS` in `src/lib/grades.ts`),
  shown on an A–E scale. Attendance logic lives in `src/lib/attendance.ts`.
- Narration uses the device’s speech voice only when the learner presses Play; every story keeps its full text.
  The Yunus story deliberately points to a missing audio file to show the error state.
- Pilot details (price, schedule, payment method) are example values in `src/content/pilot.ts`.
- Files sent in Messages or shared as Materials are kept in the browser’s IndexedDB (`src/lib/files.ts`) and cleared by
  **Reset demo data**. Production uses private object storage, as described in `docs/backend-spec.md`. The R2 files
  API (`/api/v1/files`) is ready for this but isn't wired into those screens yet.
