# Al Rawda

Arabic and Qur’an for young learners (ages 8–12): public site, family area, classroom and teacher workspace.
Next.js 16 (App Router) · Tailwind v4 · shadcn/ui-style components on Radix · React Hook Form + Zod.

Cloudflare Workers runs the server app with D1 sessions, password sign-in, email verification, private R2 documents and direct Mux video uploads with signed playback.
Enrollment, lessons and the classroom roster still use browser fixtures. Use sample data until those records are server-backed.
See [Cloudflare setup](docs/cloudflare.md) for credentials, local testing and deployment.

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

To run the Worker with local D1, R2 and email codes (Node 22.19 or later):

```bash
cp .dev.vars.example .dev.vars     # then set BETTER_AUTH_SECRET
npm run db:migrate:local
npm run db:seed:local              # retires legacy sample teacher access
npm run preview                    # http://localhost:8787, or: npm run dev:cf on :3000
```

Deployment (`npm run deploy`) is described in [docs/cloudflare.md](docs/cloudflare.md#deployment).

## Demo access

Open **/demo** (“Demo access” in the site footer) for credentials, guided flows, sign out,
“make the next save fail” and **Reset demo data**.

| Role | How to enter |
| --- | --- |
| Teacher | Sign in → **Go to teacher sign-in** → `teacher@alrawda.example` → **Forgot password?** to set the first password. Teachers cannot create an account. |
| Family | Sign in → Student → “Manage family enrollment”, or `/family/sign-in` → `parent@example.com` → **Create account**. Any other email creates a new family. |
| Student | A parent creates a classroom code in the family area (or use **Issue a code for …** on the Student sign-in), then enter it. Codes are single use and expire in 30 minutes. |

Families choose **Create account** on first use and enter the password twice (at least 8 characters with an uppercase letter and a special character).
Demo passwords stay in this browser. Use a test password only. The demo shows a recovery code on screen.
On the Worker, verify the mailbox after entering the two passwords. Only the address configured in TEACHER_EMAIL can sign in as a teacher.
Returning adults sign in with email and password. For recovery, choose **Forgot password?**, verify the code, then enter and confirm the new password.
The demo shortcuts cannot open server accounts.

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

Teachers can open **Cohorts → New cohort** to set the group name, schedule, dates, capacity and fee.
The Worker stores groups in D1 for signed-in families to choose during enrollment. Enrollment records
and seat counts still live in the browser. Create individual lessons separately in **Lessons**.

Video materials play inline with Mux Player in the teacher library, student materials and lessons.
The Worker authorizes playback and signs video, thumbnail and storyboard requests.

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

- single-use six-digit codes and incorrect attempt limits
- session persistence
- revocation that must succeed before sign-out, code entry or handoff, including when it fails
- teacher eligibility and origin checks
- R2 file access control, upload validation, quotas and rate limits

`npm run test:providers` tests SMTP configuration, direct uploads and Mux playback offline.

See [docs/cloudflare.md](docs/cloudflare.md#checks).

## Notes

- The hero photo (`public/images/hero-lesson.webp`) is AI-generated for this project and shows no real person.
- Grades: each subject is a weighted average of its categories (see `CATEGORY_WEIGHTS` in `src/lib/grades.ts`),
  shown on an A–E scale. Attendance logic lives in `src/lib/attendance.ts`.
- Narration uses the device’s speech voice only when the learner presses Play; every story keeps its full text.
  The Yunus story deliberately points to a missing audio file to show the error state.
- Pilot details (price, schedule, payment method) are example values in `src/content/pilot.ts`.
- Files sent in Messages or shared as Materials are kept in the browser’s IndexedDB (`src/lib/files.ts`) and cleared by
  **Reset demo data**. Production uses private object storage, as described in `docs/backend-spec.md`. The R2 files
  API (`/api/v1/files`) is ready for this but isn't wired into those screens yet.
