# Al Rawda — frontend prototype

Arabic and Qur’an for young learners (ages 8–12): public site, family area, classroom and teacher workspace.
Next.js 16 (App Router) · Tailwind v4 · shadcn/ui-style components on Radix · React Hook Form + Zod.

**Everything is a frontend fixture.** Sign-in links, enrollment and payment, classroom codes, live classes,
reviews, publishing and stories are simulated in the browser (`localStorage`, key `alrawda:state`) with
artificial latency. No email is sent, no backend exists and no real personal data is used.

## Run

```bash
npm install
npm run build
npm start            # http://localhost:3000
# or: npm run dev
```

## Demo access

Open **/demo** (“Demo access & reset” in the site footer) for credentials, guided flows, sign out,
“make the next save fail”, an expired-link example, and **Reset demo data**.

| Role | How to enter |
| --- | --- |
| Teacher | Sign in → Teacher → `teacher@alrawda.example` → **Open sign-in link (demo)** |
| Family | Sign in → Student → “Manage family enrollment”, or `/family/sign-in` → `parent@example.com` → **Open sign-in link (demo)**. Any other email creates a new family. |
| Student | A parent creates a classroom code in the family area (or use **Issue a code for …** on the Student sign-in), then enter it. Codes are single use and expire in 30 minutes. |

Seeded situations: Amina is confirmed (practice in progress, an assignment to submit); Idris is pending
until the teacher confirms him in **Enrollments**; Zayd has work waiting in **Reviews**.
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
links, Arabic practice with resume and hint tracking, the assignment and feedback lifecycle, stories
(missing, future, offline and narration errors, URL filters, duplicate-date recovery), plus overflow at
320/390/768/1440, keyboard focus, reduced motion and axe checks.

## Notes

- The hero image is an original SVG illustration (`src/components/public/hero-scene.tsx`), not a photo.
- Narration uses the device’s speech voice only when the learner presses Play; every story keeps its full text.
  The Yunus story deliberately points to a missing audio file to show the error state.
- Pilot details (price, schedule, payment method) are example values in `src/content/pilot.ts`.
