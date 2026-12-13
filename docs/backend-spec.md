# Al Rawda backend specification

**Production contract · v1.** The four-week program is the first deployment. The server owns identity, authorization and durable data. Current [browser actions](../src/lib/actions.ts), [client state](../src/lib/store.tsx) and [session code](../src/lib/session.ts) are integration points, never sources of production authorization. The [database guide](database-schema.md) covers relationships, indexes, transactions, recovery and verification. [schema.sql](schema.sql) is the executable PostgreSQL 16 reference.

See [parent–teacher chat and payment verification](#parent-teacher-chat-and-payment-verification), [shared teaching materials](#shared-teaching-materials) and the [private upload protocol](#private-upload-and-download-protocol).

**Deployment target.** The app now runs on Cloudflare Workers, with D1 (SQLite) instead of PostgreSQL, R2 for private objects and Better Auth for adult sign-in. The contract below still applies. Where it names PostgreSQL, pooled connections or a separate worker, use D1, R2 and Workers equivalents when each part is ported. [Cloudflare](cloudflare.md) lists what is already connected and where it differs from this spec.

## 1. Service boundary

Use Next.js App Router Route Handlers in `src/app/api/v1/**/route.ts` for browser requests. Server Components call the same server-only services directly. Keep authorization, validation and transaction logic in those services. Limit [Proxy](../src/proxy.ts) to navigation hints and safe same-origin return paths. Every route, including downloads and preview links, enforces access independently.

- Use a pooled PostgreSQL connection per transaction, parameterized SQL and explicit column lists. Read from the primary after writes. PostgreSQL owns identity, enrollment, content, progress, submissions, grades and receipts.
- Use private object storage for private chat attachments, recordings, narration and materials. Use a worker for the email outbox and object cleanup. Use a shared, atomic rate limiter with expiring keys for authentication. No correctness rule may depend on a single Next.js process.
- Use strict Zod request schemas. Reject unexpected fields, invalid IDs, non-finite scores and invalid dates. Issue UUIDs server-side. Return camelCase projections compatible with [domain types](../src/lib/types.ts). Never send the entire `AppState`.
- Keep [pilot defaults](../src/content/pilot.ts) configurable per cohort. Both tracks unlock together. Payment is an instructor-verified bank transfer. Store the fee snapshot, currency, reference, status and history. No card data or automated charge flow.

### Access policy

| Caller | Permitted scope | Never return |
| --- | --- | --- |
| Public | Public course information, open groups and authentication requests | Rosters, family records, tokens in API responses or transfer details |
| Family | Own profile, children, enrollments, private conversations, transfer instructions, confirmed children's schedules, progress, marks and reports | Other households, private reading levels, student recordings or teacher preview content |
| Student | The confirmed enrollment attached to the session, its published content, shared materials and own work | Adult conversations, siblings, payment information, roster, answer keys, staff notes or private levels |
| Teacher | Enabled invited teacher with a current `cohort_teachers` row for the requested cohort | Other teachers’ private messages, unassigned cohorts, family drafts, credentials and unrelated family data |

Derive the actor from the session. Scope queries by ownership or assignment **before** pagination and aggregation. Check confirmed status on every student request. Recheck mutable permissions inside the write transaction. Scope nested IDs together, including file references. For a family with multiple children, resolve the requested learner through `learners.family_id`. For teachers, identify the relevant enrollment through both cohort and learner. A valid role alone grants no record access.

## 2. HTTP contract

All paths below are relative to `/api/v1`. `:id` denotes one resource ID. JSON responses use `{ "data": ... }`, with `meta.nextCursor` for lists. Return `200` on reads and updates, `201` with a resource ID on creation, `202` on email acceptance, `204` without a body on deletion or sign-out. Return `X-Request-Id` on every response. Set `Cache-Control: private, no-store` on authenticated, authentication and file-link responses.

Use ISO 8601 UTC instants and `YYYY-MM-DD` for cohort-local days. Store cents as integers. Return version tokens as decimal strings in strong ETags, e.g. `"7"`. Require `If-Match` for editable resources, including autosaves and state changes. A missing work item, completion record or weekly report can be created with `If-None-Match: *`. Protect immutable one-shot actions by their state predicates. Use `Idempotency-Key` for retriable commands as defined in [the write protocol](database-schema.md#write-protocol).

Use `limit` (default 25, maximum 100) and an opaque signed cursor containing sort keys, last ID and a hash of the actor scope and filters. Reject mismatched cursors. Use the same order for page boundaries and results. Return `null` for the last cursor. Bind all filters, allowlist sort fields and exclude credentials and search terms from request logs.

### Identity

| Method and path | Input and result |
| --- | --- |
| `POST /auth/links` | `{role: family or teacher, email}` → identical `202` for eligible and ineligible addresses |
| `POST /auth/links/verify` | `{token}` → consume once and set the adult session cookie |
| `POST /auth/codes/verify` | `{code}` → consume once and set the student session cookie |
| `GET /session`, `DELETE /session` | Minimal role and display identity, or revoke the server session and clear cookie |
| `POST /family/learners/:id/codes` | Issue a one-time code and return `{code, expiresAt}` once to the owning adult |
| `POST /family/learners/:id/handoff` | Revoke this browser's family session and issue a student session in one commit |

Trim and lowercase email. Only provision a family after successful verification. Teachers are pre-provisioned and checked again on verification. Use cryptographically random link and session tokens with 32 bytes of entropy. Send links through a private outbox. A GET landing page never consumes a token. Exchange it by POST, remove it from browser location, and exclude it from referrers, telemetry and logs.

Use the six-character alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` and accept display format `ABC-234`. Normalize case and separators. Store a keyed HMAC-SHA-256 digest of codes with the secret outside the database. Store SHA-256 digests of high-entropy tokens. Reissue invalidates previous unused credentials, including expired records. Links expire after 15 minutes, codes after 30 minutes. Use a fresh random code on a digest collision.

Throttle code verification to six attempts per rolling minute per trusted client IP, with a separate device limit. Apply throttling before checking validity, independent of transaction rollback. Initially allow five link requests per address per 15 minutes and 20 per IP per 15 minutes. Silently suppress excess per-address mail with the same `202`. Return `429` on client limits. If the limiter is unavailable, fail authentication attempts temporarily with `503`.

On success rotate the prior session. Set an opaque `__Host-alr_session` cookie with `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` and 12-hour absolute expiry. Validate expiry and revocation on the server. Require same-origin checks and CSRF protection for cookie-authenticated mutations. Clear private client state on sign-out or role change, including in other tabs. Validate `next` against the signed-in role’s internal route prefix.

### Family and enrollment

| Method and path | Input and result |
| --- | --- |
| `GET /cohorts` | Group schedule, time zone, dates, fee, access period and derived availability |
| `GET /family`, `PATCH /family` | Own profile, learners and enrollment summaries, or update `adultName` |
| `PATCH /family/learners/:id` | `{displayName, ageBand}` → updated learner |
| `POST /family/enrollments`, `PATCH /family/enrollments/:id` | Create or edit a draft with `{learnerId?, learnerVersion?, displayName, ageBand, accessNote?}`. Return learner and draft IDs, reference, version and next step |
| `PUT /family/enrollments/:id/cohort` | `{cohortId}` → recheck availability and quote the current fee |
| `GET /family/enrollments/:id`, `DELETE /family/enrollments/:id` | Status, history and applicable instructions, or discard a draft only |
| `POST /family/enrollments/:id/submit` | Reserve one seat and return the submitted enrollment with reference and deadline |
| `GET /family/learners/:id/{schedule,progress,grades,reports,attendance}` | Student-specific summaries, excluding meeting URLs and private fields |
| `GET /teach/enrollments`, `GET /teach/enrollments/:id` | Submitted records only. Filter by `q`, `cohort`, `status`, `sort=oldest/newest`. Search learner, adult, email and reference |
| `POST /teach/enrollments/:id/confirm`, `POST /teach/enrollments/:id/correction` | Confirm a matched transfer or send back a nonblank `reason`. Return updated status and history |

Follow the [enrollment form](../src/components/family/enroll-wizard.tsx) for names of 2–30 characters, age bands `8-9` or `10-12` and access notes up to 300 characters. Save learner and draft atomically. If editing an existing learner, also check its profile version. Step 1 is unsaved, step 2 has a learner and step 3 has a group. A quote reserves no capacity.

| From | Command | Result and side effects |
| --- | --- | --- |
| Draft | Submit | Lock and recheck seat and fee. Set `pending`, submission time and payment deadline three **calendar days** after the local submission date. Append one history event |
| Pending | Request correction | Set `needs_action` with reason. Keep the seat. Family resolves in the private conversation |
| Pending or needs action | Confirm | Set `confirmed`, clear issue and record teacher and time. Unlock both tracks. No second seat |
| Pending or needs action | Operator cancellation | Release the seat and record cancellation. Proposed staff procedure only |
| Confirmed | Repeat confirm | Return existing confirmation without changing time or history |

A new submit command on an already submitted record returns its current state. Reject other transitions. Never automatically cancel on the deadline or close classroom access at course end without an explicit policy. The pilot has one active enrollment per learner and no renewal workflow. A full cohort or changed fee returns `409`, leaves the draft intact and sends the UI back to step 2 for a fresh quote.

### Parent-teacher chat and payment verification

Provide **Messages** in the family and teacher portals. Open the same conversation from enrollment details and the teacher's payment queue. Parents can ask a general question, request bank details or send a screenshot or document while payment is still pending. Keep the learner, transfer reference, amount, currency and current status visible next to the conversation. Only the enrolled child's family and the selected, currently assigned teacher may participate.

Use one private conversation per **enrollment and teacher**. This keeps siblings' payments and different teachers' conversations separate. An enrollment must be `pending`, `needs_action` or `confirmed`. Chat remains available after confirmation. Block drafts and cancelled records. If the teacher is removed or disabled, close access for both sides immediately. Let the family contact another assigned teacher in a separate thread. Do not forward earlier receipts or messages to that teacher. Never expose chat in the learner portal, including notification previews, search, counts and attachment URLs.

| Method and path | Contract |
| --- | --- |
| `GET /family/enrollments/:id/teachers` | Eligible recipients only. Return teacher IDs and display names for this enrollment |
| `POST /conversations` | `{enrollmentId, teacherId?}`. Family selects a recipient. For teacher initiation derive teacher ID from the session. Validate current assignment and ownership. Return existing thread with `200` or create once with `201` |
| `GET /conversations` | Scoped inbox ordered by `updatedAt DESC, id DESC`. Return thread ID, learner display name, reference, status, other party's display name, last sequence, time and unread count |
| `GET /conversations/:id/messages` | Without cursor return newest page in ascending sequence order. `beforeSeq` fetches older messages and `afterSeq` catches up. Reject both together. Include `hasMore` and last returned sequence |
| `POST /conversations/:id/messages` | `{kind, body?, attachmentIds?}` plus `Idempotency-Key`. Return `201` and the committed message ID, thread ID, sequence and time. The server derives the sender, enrollment and reference |
| `PUT /conversations/:id/read` | `{throughSeq}` advances only the caller's read position through the last displayed message. Ignore backward movement. Reject a sequence beyond the thread's last message |
| `GET /conversations/:id/transfer-instructions` | Reauthorize the participant. Return current approved beneficiary, bank, account or IBAN, routing information as applicable, currency, amount, reference, deadline and instruction version. Exclude all other households and accounts |
| `POST /teach/enrollments/:id/confirm` or `/correction` | Existing commands accept optional `evidenceId` identifying a family attachment from this enrollment and this teacher's conversation. Correction also requires `reason`. Require version and idempotency key |

**Message types and delivery.** Use `message` for text or files, `bank_request` for a family request, `bank_details` for a teacher's link to verified instructions, and `payment_proof` for a family message containing at least one file. Bank request and details messages have no attachments. Render plain text only, trim whitespace and enforce a maximum of 4,000 characters. A normal message must have text or files. Reject duplicate attachment IDs. Return ordered file descriptors with safe name, media type, byte count and ID. Serialize sequence numbers as decimal strings.

An example parent message after two uploads have cleared scanning follows.

```json
{
  "kind": "payment_proof",
  "body": "I transferred the enrollment fee yesterday. Could you check it?",
  "attachmentIds": [
    "4068a900-d997-4870-923e-1787c714b37b",
    "580307c9-0804-41b4-8dde-b031871fd2d5"
  ]
}
```

Deliver new messages by polling `afterSeq` every five seconds while the conversation is visible. Stop on sign-out or permission failure. On resume, fetch consecutive pages until caught up and deduplicate by thread and sequence. Read state is per participant and persists across devices. A lost acknowledgement retries with the original key. A notification may say “New message” and link to the authenticated inbox. Exclude bank details, filenames, message bodies and learner names from push, email and log previews.

**Bank details and proof review**

1. A teacher responds to a bank request by sharing the current verified instruction card. The link resolves at read time. Only authorized operations staff can rotate the encrypted destination. A message cannot alter the payee. If the current instructions are missing, return `409 instructions_unavailable` and alert staff. Never use an earlier account or example details as a fallback.
2. Ask the family to crop screenshots to the transaction, hide unrelated balances and never send passwords, payment card data or one-time codes. Show “Sent for review” after the message commits. A file upload, scan or chat message cannot confirm a transfer or unlock the classroom.
3. The teacher compares the reference, amount, currency and date with the receiving account's transaction record. A screenshot alone is insufficient. From the conversation, the teacher can request a correction or explicitly confirm a match. The family may send replacement evidence in the same thread while `needs_action` remains in force.
4. Lock and reauthorize the enrollment and evidence. If provided, the attachment must still be ready and accessible to the reviewer. Commit the decision, history, audit and receipt together. Display status in both portals from the enrollment record. A second reviewer cannot overwrite the first decision or consume another seat. Keep the payment audit independent of file retention.

### Shared teaching materials

Provide a **Materials** section in both teacher and student portals. Teachers upload and manage, students browse and download. A class is one scheduled lesson within a cohort. In this model all confirmed learners of its cohort belong to that class. A class selection controls where the file appears and when it becomes available. It does not select individual students.

| Method and path | Contract |
| --- | --- |
| `GET /teach/materials/targets` | Return assigned cohorts and their selectable classes with IDs, cohort names, titles, tracks, local dates, publication and cancellation state. Group the checkboxes by cohort |
| `POST /teach/materials` | `{title, description?, track?, assetIds, cohortIds, lessonIds}` plus idempotency key. Publish to all valid targets in one transaction. Return `201`, ID, version, normalized targets and file descriptors |
| `GET /teach/materials`, `GET /teach/materials/:id` | Own materials with current management rights over all targets. Filter by cohort, lesson, track or active/withdrawn state |
| `PUT /teach/materials/:id` | Replace metadata, ordered asset IDs and entire target selection with `If-Match`. Keep existing file IDs when only the audience changes. Recheck old and new scope |
| `DELETE /teach/materials/:id` | Withdraw from every destination with `If-Match`. Return `204`. Preserve audit and schedule file cleanup under retention policy |
| `GET /learn/materials`, `GET /learn/materials/:id` | Confirmed enrollment only. Filter by `lessonId` or `track`. Order by `publishedAt DESC, id DESC`. Return title, description, subject, teacher display name, relevant class labels, date and available file descriptors |
| `POST /assets/:id/access` | Recheck access to this specific attached file at download time. Do not reuse list authorization or return another cohort's target metadata |

For example, a teacher uploads one worksheet once and selects a whole cohort and two classes from other groups. The publish call contains the existing object ID and all destinations.

```json
{
  "title": "Week 2 vocabulary cards",
  "description": "Print one set and cut along the dotted lines.",
  "track": "arabic",
  "assetIds": ["2a0a5829-b37e-45b5-a730-962104b22b12"],
  "cohortIds": ["95517f84-151e-4498-880c-e929f71e812a"],
  "lessonIds": ["3df38292-05bb-4d75-b60c-542bd278ed6d", "93791985-39f2-49ff-9b1e-7cf08eaf037c"]
}
```

- Require a trimmed title of 2–120 characters, description up to 600, 1–10 distinct ready files owned by this teacher and at least one destination. `track` is an optional subject label. It cannot grant access. Derive each lesson's cohort from the database. Validate **every** requested destination before normalizing duplicates. Reject an unauthorized or stale selection in full.
- Keep one publication and one object per uploaded file. Collapse repeated IDs and remove redundant class selections covered by a whole cohort. The teacher can change the audience without uploading again. Never create file copies or a row per recipient.
- A cohort target appears immediately in its confirmed students' libraries. A class target appears in the library and the selected lesson’s Materials section once the lesson is published and not cancelled. Allow selection of draft classes with an explicit “visible when published” indication. A reschedule keeps the same lesson ID. Cohort-wide resources remain available independently of individual class cancellations.
- Membership is evaluated on every request. Later confirmations gain access automatically. Removing a target, withdrawing the item, cancelling a class or losing enrollment removes access through that path. An overlapping valid path still grants access. Show one item even when multiple classes match. Never disclose other destination names, students or private payment files.


### Teacher workspace

| Method and path | Contract |
| --- | --- |
| `GET /teach/cohorts`, `GET /teach/cohorts/:id`, `GET /teach/cohorts/:id/learners/:learnerId` | Assigned groups, roster, joined flags, progress, feedback, gradebook, reports and teacher-only reading checks |
| `GET /teach/lessons/:id/attendance`, `PUT /teach/lessons/:id/attendance` | Read or save the confirmed roster as one versioned register. Validate present, late, absent or excused and any minutes late against class duration. Never replace participation grades |
| `GET /teach/lessons`, `POST /teach/lessons`, `GET /teach/lessons/:id`, `PUT /teach/lessons/:id` | List by cohort, track and publication status in chronological order. Save lesson content and ordered materials together |
| `PUT /teach/lessons/:id/publication` | `{published}` sets or clears `publishedAt` after validation |
| `PUT /teach/lessons/:id/session` | `{session, date?, time?}`. Rescheduling needs a valid new slot and retains the previous instant |
| `PUT /teach/lessons/:id/meeting` | `{meetingUrl, applyToTrack}` → number updated, including the target and optionally all same-cohort, same-track lessons dated today or later |
| `PUT /teach/lessons/:id/practice` | `{title, questions}` → append an immutable Arabic practice revision. Use the lesson version and increment it |
| `GET /teach/stories`, `POST /teach/stories`, `GET /teach/stories/:id`, `PUT /teach/stories/:id` | Filter by cohort, month and status including derived live state. Save draft, reviewed or scheduled content. Preview via scoped detail |
| `GET /teach/reviews`, `GET /teach/reviews/:id` | Attempts by status and track, oldest first. Default to submitted. Detail includes work and review history |
| `POST /teach/reviews/:id/feedback` | `{nextStep, revisionAllowed, score}` → reviewed attempt and homework mark |
| `POST /teach/enrollments/:id/marks`, `PATCH /teach/marks/:id`, `DELETE /teach/marks/:id` | Create, edit or remove manual marks. Generated marks are read-only |
| `PUT /teach/enrollments/:id/reports/:week` | Publish or replace `{arabic, quran, overall}` comments and teacher attribution for one week |

Reuse [lesson](../src/components/teach/lesson-editor.tsx) and [story](../src/components/teach/story-editor.tsx) form validation on the server. Lessons use week 1–4, title 3–90 characters, objective ≥10, duration 15–120 minutes, recap ≤1,200 and activity ≤600. Require a canonical HTTPS Meet URL with exact host `meet.google.com`, no userinfo or custom port, and a meeting path. Lock bulk targets in ID order, update all or none and increment every affected version. Freeze cohort and track once content has dependent work.

Story retellings require at least 80 characters. Reviewed and scheduled stories need a valid local day, a reference in the editor’s Surah format and a question of at least 10 characters. Require explicit confirmation when moving or withdrawing live content. Preserve stable slugs across edits. A date collision returns the authorized teacher’s conflicting story ID and a suggested free date. Recheck the slot when saving again.

### Classroom

| Method and path | Contract |
| --- | --- |
| `GET /learn/{home,schedule,progress,grades,reports}` | Current enrollment only. Include server time, local day, next class, progress, unread feedback or grades as appropriate |
| `GET /learn/lessons`, `GET /learn/lessons/:id` | Published lessons by optional track. Return materials, availability and join state |
| `POST /learn/lessons/:id/join`, `PUT /learn/lessons/:id/completion` | Recheck access and return Meet destination on success, or set `{done}` independently |
| `GET /learn/stories`, `GET /learn/stories/today`, `GET /learn/stories/:slug` | Released archive newest first. Filter by series and read/unread. A gap today returns `200` with `data: null` |
| `PUT /learn/stories/:id/read` | Explicitly mark read. Preserve the first read time |
| `GET /learn/practices/:id`, `POST /learn/practices/:id/rounds` | Return current or last round and sanitized questions. Start or explicitly restart with `{restart}` |
| `POST /learn/rounds/:id/events` | `{type, questionKey, selection?, visible?}` → versioned state for `select`, `hint`, `replay`, `check`, `retry` or `next` |
| `GET /learn/assignments/:id`, `PUT /learn/assignments/:id/draft` | Task, own draft, work version and attempts, or save `{text}` only |
| `POST /learn/assignments/:id/attempts` | `{text, recordingSource?, recordingId?}` → numbered attempt and new work version |
| `PUT /learn/attempts/:id/seen` | Set first seen timestamp only for the current student's reviewed attempt |

**Release and time.** Use the cohort’s IANA time zone (pilot `America/New_York`) and server clock for dates. Reject nonexistent wall times and require an explicit valid offset for ambiguous times. Apply [join rules](../src/lib/schedule.ts) on every request. Cancelled and completed classes cannot be joined. Teacher-open classes permit early entry. Otherwise allow from ten minutes before start through the scheduled end inclusive. A join click records interest once. The teacher’s register takes precedence over the join timestamp for attendance.

Use [release selectors](../src/lib/selectors.ts) on the server. Published lessons appear on the schedule. Practice opens on the lesson date. Assignments open on `availableFrom` or the lesson date and accept work through the inclusive due day unless late work is allowed. Closed work remains readable. Only scheduled stories dated today or earlier are visible. Direct links, related series entries, audio access and read writes must enforce the same rule.

**Practice.** Pin a revision at start. Validate nonempty, contiguous questions with unique keys, valid pictures, distinct option IDs and an answer key composed only of those IDs. Accept one selection for matching or an ordered array for phrase building. Save unchecked selections and progress. Persist hint use before revealing hints. Checking compares against the stored key, increments tries once and returns correctness. Retry clears selection while retaining tries, replays and hint history. Require a correct answer before advancing. Finish on the final advance. Restart preserves vocabulary and best quiz score. See [grading logic](../src/lib/grades.ts).

**Submissions.** Debounce text autosave at 900 ms, serialize saves and flush before submission. Enforce `maxChars` on trimmed submissions. Text requires ≥3 characters. A reading task accepts a verified recording, `in_class` or a note of ≥3 characters. Permit another attempt only after the latest review explicitly allows revision. Feedback requires 15–400 trimmed characters and 0–10 points in half-point increments. Preserve each review, including its score. Only the latest reviewed attempt counts toward homework. A newer unreviewed submission does not remove the old mark.

**Grades.** Manual marks carry `track, kind, title, week, date, score, outOf, comment?, lessonId?`. Require a positive denominator, score in range, title ≥3 characters and a matching class for participation. Reject category/track combinations outside the weights below so an entered mark never silently disappears from a grade.

| Subject | Homework | Quiz | Recitation | Participation |
| --- | ---: | ---: | ---: | ---: |
| Arabic | 40% | 40% | — | 20% |
| Qur’an | 20% | — | 60% | 20% |

Divide total points earned by total points possible per category, reweight present categories, then average subjects with marks. Return null for missing grades. Round only for display. Grade thresholds are A ≥90, B ≥80, C ≥70, D ≥60 and E below 60. For attendance, follow the [register rules](../src/lib/attendance.ts). Present and late count as attended. Exclude excused and unrecorded classes from the rate. Reports require at least one mark through that week and three comments of ≥10 characters each. Reports store comments and derive cumulative numbers on read. Editing earlier marks changes older reports.

## 3. Files and failure handling

### Private upload and download protocol

Use a private, versioned bucket with separate prefixes and storage permissions for adult messages, library content, student recordings and course files. Disable public listing and anonymous reads. Encrypt in transit and at rest. Keep signing and decryption keys out of the browser and PostgreSQL.

| Purpose | Authorized uploader and binding | Limits and types |
| --- | --- | --- |
| `chat` | Authorized family or teacher, bound to one conversation and sender side | Up to 6 files per message, 10 MiB each. PNG, JPEG, WebP, GIF, HEIC/HEIF, PDF, plain text, DOCX, PPTX and XLSX |
| `library` | Assigned teacher, bound to owner before destinations are selected | Up to 10 files per publication, 25 MiB each. Chat formats plus MP3, M4A, WAV, OGG, MP4 and WebM |
| `recording` | Student, bound to own confirmed enrollment | One per attempt, 10 MiB. MP3, M4A, WAV, WebM or OGG. Keep the in-class alternative |
| `material`, `narration` | Teacher within one assigned cohort for inline lesson files or story audio | Use the library limit and restrict narration to supported audio |

1. `POST /assets` with `{purpose, displayName, mediaType, sizeBytes, sha256, conversationId?, cohortId?}` validates permissions, quota, type and size. Server derives owner, chooses a random object key, persists `pending` and returns an upload ID and a write-once grant expiring in five minutes. Reissuing a grant must reauthorize. Never store grants in an idempotency receipt.
2. Send bytes directly to the reserved quarantine object. Require an exact length and checksum. `POST /assets/:id/complete` checks ownership and exact object version, then queues inspection. Return `202` while processing. `GET /assets/:id` reports status to the authorized uploader. Use pending rows as durable scan jobs, claim with an expiring lease and recover stalled jobs. Mark ready only after verifying file signatures, size, checksum and malware scan against the same immutable version. Reject executables, active HTML/SVG, macros, encrypted archives and content that cannot be inspected. Extension and client MIME checks alone are insufficient.
3. Attach only `ready` assets with the matching owner and purpose. Recheck under lock. Failed attachment transactions leave clean, unattached objects available for retry for 24 hours. An upload in quarantine is never downloadable. An unavailable scanner leaves the object pending, with bounded retries and an operator alert.
4. `POST /assets/:id/access` verifies the current session, attachment and release rules every time. For chat, authorize and stream the specific version via an authenticated handler. For library, recording and course files, return a single-object read grant valid for at most 60 seconds. Previously issued grants can remain usable until expiry. Only an assigned teacher may retrieve a submitted recording. Keep story text available if narration fails.
5. Use sanitized filenames, `Content-Disposition: attachment` for documents, `nosniff` and `private, no-store`. For previews, serve only a sanitized rendition with the same audience checks. Never expose object locators in lists or log signed URLs. Record private file access by actor, asset ID, request ID and time. Do not persist chat drafts, payment data or files in local storage, IndexedDB or a service-worker cache.

Rate-limit writes and upload reservations per account across application instances. Enforce byte quotas before issuing grants. Back off on `429`, stop retries on a policy rejection and preserve unsent text in memory until the user leaves or signs out.

| Failure | Expected recovery |
| --- | --- |
| `409 asset_pending` | Poll upload status with backoff. Keep entered text and destination selection |
| `409 attachment_used` or `key_reused` | Reconcile the existing send. A changed payload requires a fresh command key |
| `409 target_changed`, `412 version_mismatch` | Reload current targets or publication and resolve the conflict. Commit no partial distribution |
| `404 not_found` | Same result for an unknown, unassigned, withdrawn or inaccessible thread, proof or material |
| `413 file_too_large`, `415 unsupported_type`, `422 file_rejected` | Identify the offending file by input index. Replace it without resending successful uploads. Do not expose scanner output |
| `503 storage_unavailable` | Retry authorized operations with the same key. Never fall back to an unverified file, sample account or browser-only save |


### Error envelope

Return a stable machine-readable reason, a safe localized message, an optional field and a correlation ID. For example, a last-seat loss returns HTTP `409`.

```json
{
  "error": {
    "code": "conflict",
    "reason": "cohort_full",
    "field": "cohortId",
    "message": "This group filled up. Choose another time.",
    "retryable": false
  },
  "requestId": "619877cc-dac5-4f76-a445-dbb07d2183d6"
}
```

| HTTP | Code and typical reason | Client recovery |
| --- | --- | --- |
| 400 | `invalid`, malformed JSON or cursor | Correct the request |
| 401 | `unauthenticated`, missing or expired session | Clear private state, sign in again and restore a safe destination |
| 403 | `forbidden`, wrong role, unconfirmed classroom or CSRF failure | Explain access requirements without exposing private records |
| 404 | `not_found`, absent, out of scope or unreleased | Same unavailable view for hidden and missing resources |
| 409 | `conflict`, `cohort_full`, `fee_changed`, `active_enrollment`, `story_slot_taken`, `already_reviewed`, `attempt_pending`, `assignment_closed`, `join_closed` or `key_reused` | Keep input. Refresh the affected resource, choose a new slot or open existing work |
| 412 / 428 | `conflict`, stale or missing version precondition | Fetch latest version and offer reload or copy. Never silently overwrite |
| 413 / 415 | `invalid`, oversized or unsupported upload | Choose a smaller or supported file, or read in class |
| 422 | `invalid`, field validation or `invalid_credential` | Focus first invalid field. Invalid, expired, revoked and used credentials get the same message per sign-in method |
| 429 | `rate_limited` | Honor `Retry-After` in seconds. Suppress immediate retry |
| 500 | `failed`, unexpected fault | Show request ID. Retain unsaved work and reconcile uncertain writes |
| 503 | `failed`, unavailable dependency or exhausted transient database retries | Return `Retry-After`, use bounded backoff and retry only reads or protected writes |

Keep `offline` as a client-only error. If no request left the device, retain input and the last loaded view. After a timeout or disconnected response, the commit status is unknown. Reconcile via a read or the **same** idempotency key and payload. Never show “saved”, “sent” or “marked as read” before confirmation. Offer a manual retry and warn on navigation with unsaved work. No background replay of private data after sign-out.

Map expected errors to typed results at the service boundary and adapt them to the current `ApiError` fields. Handle async mutation failures in the form itself. Unexpected render failures go to [the error boundary](../src/app/error.tsx). Redact SQL, stack traces, email addresses, codes, cookies, meeting links, child names, free text, object URLs and request bodies from responses to faults and from logs.

## 4. Rollout and release tests

1. Provision the database, private storage, worker, limiter, teacher invitations and cohort assignments. Import reviewed course content with stable ID mappings. Keep demo resets, fixture failures and sample accounts isolated in development. Never trust or import browser identity, marks or payment flags.
2. Replace the session cookie, then move enrollment, published content, learner work and grades in dependency order. Remove the shared fixture provider from private production pages. Invalidate affected views after commit and refetch on tab focus. Do not mix fixture writes with production reads.
3. Reuse the [enrollment](../e2e/enrollment.spec.ts), [practice](../e2e/practice.spec.ts), [feedback](../e2e/feedback.spec.ts) and [story](../e2e/stories.spec.ts) scenarios against isolated seeded test data with separate browser contexts. Replace demo-only sign-in and failure hooks with test mail and controlled dependency faults.

| Release test | Required result |
| --- | --- |
| Change family, learner, cohort or asset ID in a direct request | No foreign record, count, signed URL or private level returned |
| Race two submits for the last seat or two verification attempts for one code | Exactly one reservation or one new session. Loser receives a recoverable response |
| Drop the response after attempt creation, then retry. Deliver a late autosave | One attempt, cleared draft and no stale overwrite |
| Race reviews, inject a failure before writing the mark, allow revision | No partial feedback, one current homework mark, prior attempts readable |
| Restart server and browser during practice. Edit the question set and retry a check | Resume the pinned revision, count the check once, preserve the best score |
| Exercise local midnight, daylight-saving transitions, duplicate story dates and cancelled classes | Correct releases and joins with no early content leak |
| Revoke teacher membership, lose object storage or stop the mail worker | Deny new grants, preserve readable work, recover queued mail within expiry |
| Send proof from one family and retry after losing the response | Exactly one message. No enrollment change until a teacher confirms. Neither another household nor another teacher can download the receipt |
| Rotate bank details and reopen an earlier teacher reply | Only currently approved details appear. An empty configuration returns a recoverable error |
| Upload once to two classes and one cohort. Add a learner later and then withdraw the item | One object per file. One card per eligible learner, including new confirmations. No new grants after withdrawal |
| Mix valid and unauthorized targets, substitute a chat file, or interrupt scanning | No partial publication, sensitive file disclosure or unscanned download |
| Restore a backup into isolation | Reconcile enrollments, attempts, grades and attached files before serving traffic |

**Decisions to revisit before launch.** Confirm retention periods for learner records, recordings, chats and payment evidence, access after the pilot, whether reports must be frozen at publication, and how staff handle expired reservations. The proposed defaults preserve manual confirmation and live grade calculations.
