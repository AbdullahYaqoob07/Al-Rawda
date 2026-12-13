# Al Rawda database schema

**Production design · PostgreSQL 16.** [schema.sql](schema.sql) defines the exact columns, types, defaults, checks, foreign keys and indexes. [Backend specification](backend-spec.md) defines authorization and API behavior. [schema-checks.sql](schema-checks.sql) exercises the database constraints with disposable data. These files have no connection to the running frontend.

**Deployment target.** Production storage is now Cloudflare D1 (SQLite). This PostgreSQL design remains the logical reference model for porting the domain tables. So far, D1 holds only Better Auth's tables (`migrations/`), described in [Cloudflare](cloudflare.md).

## Relationship map

Arrows show the main ownership paths. A learner’s academic records belong to a specific enrollment, so a later cohort cannot inherit prior grades, submissions or session privileges.

```mermaid
erDiagram
    FAMILIES ||--o{ LEARNERS : manages
    LEARNERS ||--o{ ENROLLMENTS : applies
    COHORTS o|--o{ ENROLLMENTS : accepts
    ENROLLMENTS ||--o{ ENROLLMENT_EVENTS : records
    TEACHERS ||--o{ COHORT_TEACHERS : assigned
    COHORTS ||--o{ COHORT_TEACHERS : staffed
    COHORTS ||--o{ LESSONS : schedules
    COHORTS ||--o{ STORIES : releases
    STORIES ||--o{ STORY_READS : read
    ENROLLMENTS ||--o{ STORY_READS : records
    LESSONS ||--o| PRACTICES : offers
    PRACTICES ||--|{ PRACTICE_REVISIONS : versions
    PRACTICE_REVISIONS ||--|{ QUESTIONS : contains
    PRACTICE_REVISIONS ||--o{ PRACTICE_ROUNDS : pins
    ENROLLMENTS ||--o{ PRACTICE_ROUNDS : starts
    PRACTICE_ROUNDS ||--o{ ANSWERS : saves
    LESSONS ||--o| ASSIGNMENTS : sets
    ASSIGNMENTS ||--o{ ASSIGNMENT_WORK : receives
    ENROLLMENTS ||--o{ ASSIGNMENT_WORK : owns
    ASSIGNMENT_WORK ||--o{ ATTEMPTS : submits
    ENROLLMENTS ||--o{ MARKS : earns
    ENROLLMENTS ||--o{ REPORTS : receives
```

## Storage and projection rules

| Tables | Persisted facts and read model |
| --- | --- |
| `families`, `learners`, `teachers`, `cohort_teachers` | Unique normalized adult email per role. One family per child. Teacher membership is many-to-many. Only an age band is needed |
| `cohorts`, `enrollments`, `enrollment_events` | Derive family through learner. Draft fee and cohort are absent until selection. Snapshot fee and currency on selection, recheck on submit. Derive step from selection and seat usage from active statuses. Display `closed` before `full` before `open`. Sequence-generated references can have gaps |
| `magic_links`, `classroom_codes`, `sessions` | Digests, issuance, expiry and revocation. Exactly one session FK determines role. Student identity resolves through enrollment. No browser role JSON |
| `lessons`, `materials`, `lesson_progress` | A non-null `published_at` means published. Derive local date and time from `starts_at`. Ordered material holds text lines or a file. One progress row preserves independent join and completion timestamps, attendance, optional minutes late, register note, teacher and time |
| `stories`, `story_reads` | Date, status, stable cohort slug, optional series, paragraphs and narration. Validate `key_words` as ordered `{ar,en}` pairs. A read row records explicit first read |
| `practices`, `practice_revisions`, `questions` | One practice per lesson. Latest revision is highest number. Ordered question options use JSON arrays of `{id,label,arabic?,translit?,picture?}`. Ordered correct IDs stay server-side |
| `practice_rounds`, `answers`, `vocabulary`, `last_activity` | One unfinished round per enrollment and practice. A composite FK pins answers to questions of that revision. A vocabulary row implies practiced. Derive resume title and safe path from the referenced activity |
| `assignments`, `assignment_work`, `attempts` | One assignment per lesson. Derive track through lesson. Keep a versioned parent after clearing a draft. Attempts retain original response, submission number, optional recording and complete review. Null `reviewed_at` means submitted |
| `reading_checks`, `marks`, `reports` | Staff-only reading level lives separately from shareable next step. Identify homework source by enrollment, assignment and attempt number. Identify quiz source by round. Resolve teacher display names by ID. Report numbers derive from current marks through the requested week |
| `assets` | Private storage locator, uploader, media type, byte count, checksum and lifecycle state. A recording must match the submitting enrollment. File bytes stay outside SQL |
| `receipts`, `email_outbox`, `audit_events` | Short-lived deduplication results, encrypted email jobs and append-only metadata for sensitive changes. Polymorphic actor and resource IDs are historical references validated by the service |

Composite keys such as `(enrollment_id, cohort_id)` and `(lesson_id, cohort_id)` prevent mixing groups in a single record. Additional unique keys on parent tables support these foreign keys. Foreign keys alone cannot establish actor permissions, valid state transitions, file readiness, capacity, JSON item shape or that a mark's track, week and lesson match its source. Check these in the same transaction as the mutation. For generated marks derive those fields from the source lesson. Freeze assignment definitions once work exists. Validate finite numeric values and precision before SQL coercion.

## Messages, payments and material access

The [HTTP contracts](backend-spec.md#parent-teacher-chat-and-payment-verification) and [upload rules](backend-spec.md#private-upload-and-download-protocol) use separate file relationships for adult messages and teaching materials. The database stores one metadata row per uploaded object. A publication can refer to multiple files, cohorts and lessons. The audience is resolved when someone asks to read it.

```mermaid
erDiagram
    ENROLLMENTS ||--o{ CONVERSATIONS : scopes
    TEACHERS ||--o{ CONVERSATIONS : receives
    CONVERSATIONS ||--o{ CHAT_MESSAGES : orders
    CHAT_MESSAGES ||--o{ MESSAGE_FILES : attaches
    ASSETS ||--o| MESSAGE_FILES : binds
    MESSAGE_FILES o|--o{ ENROLLMENT_EVENTS : supports
    COHORTS ||--o{ TRANSFER_INSTRUCTIONS : versions
    TEACHERS ||--o{ LIBRARY_ITEMS : publishes
    LIBRARY_ITEMS ||--|{ LIBRARY_FILES : contains
    ASSETS ||--o| LIBRARY_FILES : supplies
    LIBRARY_ITEMS ||--|{ MATERIAL_TARGETS : grants
    COHORTS ||--o{ MATERIAL_TARGETS : receives
    LESSONS o|--o{ MATERIAL_TARGETS : narrows
```

### Conversation and payment records

| Relation | Ownership and invariants |
| --- | --- |
| `conversations` | Unique enrollment and recipient teacher. The family is derived through the learner. Freeze learner ownership and enrollment identity after submission. Teacher membership must still exist for both sides to access the conversation |
| `chat_messages` | Opaque message ID plus ordered primary key `(conversation_id, seq)`. Sender is one of the two thread participants. Message type distinguishes questions, bank requests, verified instruction links and evidence |
| `message_files` | Ordered slots 1–6. Composite keys enforce the same enrollment, thread and sender. A deferred constraint verifies the declared attachment count when the transaction commits. Bind each asset once |
| `transfer_instructions` | At most one active encrypted instruction set per cohort. `sealed_details` holds the authenticated encryption envelope, `key_id` identifies a key managed outside SQL. Rotate under the cohort lock by retiring the old row and inserting the new one atomically |
| `enrollment_events.evidence_id` | Optional attachment ID for confirmation or correction. A composite FK requires a family upload on the same enrollment. The service also checks reviewer identity against the conversation and the current scan state. Purging bytes retains an audit reference |

**Sending a message.** Apply the [write protocol](#write-protocol) with an idempotency key. Lock the enrollment, current assignment, conversation and requested assets in that order, sorting multiple asset IDs. Check active session, sender, state, readiness, ownership and file count. Allocate the next sequence using `UPDATE rawda.conversations SET last_seq = last_seq + 1, updated_at = clock_timestamp() WHERE id = $1 RETURNING last_seq`. Insert the message, ordered references, audit and receipt before commit. A rollback consumes no sequence. Prevent any mutation of sent content except an approved retention or deletion job.

For a read acknowledgement use `GREATEST(existing_position, through_seq)` on the participant's own column. Derive unread counts from opposite-sender rows beyond that position. Avoid incrementing counters in the browser. A read should never reorder the inbox. This example fetches the next page using a server-computed session digest, thread UUID, last seen sequence and bounded limit.

```sql
SELECT m.id, m.seq, m.sender, m.kind, m.body, m.sent_at
FROM rawda.chat_scope($1::bytea) AS scope
JOIN rawda.chat_messages AS m ON m.conversation_id = scope.conversation_id
WHERE m.conversation_id = $2 AND m.seq > $3
ORDER BY m.seq
LIMIT $4;
```

Fetch attachment descriptors for this authorized page in a bounded batch. Reauthorize before preview or download. Bank messages carry a pointer to the conversation’s current instructions. Do not copy the account number into message text, search indexes, receipts or notifications. Store the instruction version ID in the access audit. Require an audited operations procedure for changing the beneficiary and reviewing the change.

### Materials and downloads

| Relation | Ownership and invariants |
| --- | --- |
| `library_items` | One teacher-owned publication with editable title, description, optional subject, version and withdrawal time. Existing `materials` rows remain the ordered content authored inside a lesson |
| `library_files` | Ordered slots 1–10. The owner and purpose FK excludes other teachers' files, chat receipts and student recordings. The same file is referenced once regardless of audience size |
| `material_targets` | One `(item_id, cohort_id, lesson_id)` tuple per grant. A null lesson selects the entire cohort. A composite FK validates the class within its cohort. `UNIQUE NULLS NOT DISTINCT` rejects repeated cohort grants |
| `student_materials` | Distinct enrollment/item pairs for confirmed students, active publications and at least one ready file. Class grants require published, non-cancelled lessons. The view spans **all** enrollments. Restrict it to the current session before projecting data |
| `chat_scope` and `shared_file` | Invoker-rights functions for scoped inbox and file reads. The latter returns a single approved object version or no row. Restricted to trusted backend callers. They do not replace service write authorization |

**Publishing and editing.** Use the same transaction for the item, file links, target rows, audit and receipt. Lock the existing item for edits and check its version. Verify the teacher is enabled and owns the publication. Resolve every selected class, lock its membership and lesson rows in stable order and verify current assignment to every original and new cohort. Reject missing targets before deduplicating. Validate all asset IDs under lock. Replace child rows within this transaction and increment the parent version. Deferred checks reject a published item with no files or no targets. Always lock the parent before changing its children to serialize competing edits.

**Visibility example.** Share one PDF to group A and two published classes in group B. This creates one asset, one library item, one file link and three targets, independent of roster size. A confirmed student in either group sees one library entry. Removing the first class leaves the second grant intact. Removing both class grants removes group B access. Group A remains unchanged. Reassigning a lesson to a different cohort requires resolving dependent targets first.

```sql
SELECT i.id, i.title, i.description, i.track, i.published_at
FROM rawda.sessions AS s
JOIN rawda.student_materials AS visible ON visible.enrollment_id = s.enrollment_id
JOIN rawda.library_items AS i ON i.id = visible.item_id
WHERE s.token_hash = $1::bytea AND s.revoked_at IS NULL
  AND s.expires_at > statement_timestamp()
ORDER BY i.published_at DESC, i.id DESC
LIMIT $2;
```

For one class filter authorized items by a matching target in that learner's cohort. Check the lesson's publication before returning its name. Filter file descriptors to ready assets. For downloads call `SELECT * FROM rawda.shared_file($1::bytea, $2::uuid)` with the server's session digest and asset ID. Never send its raw storage result to the client. No row means deny. The student path uses the same visibility view as listing. The publication owner must remain assigned to all targeted groups for management access. A staff removal does not erase course content. An operator can withdraw it under the audited administrative procedure.

**Privileges.** Revoke direct database access from browsers and anonymous roles. Run migrations as the schema owner. Grant the backend only schema usage, necessary table permissions and explicit execute on the two invoker-rights helpers. Restrict instruction rotation, scan transitions, purge and audit maintenance to dedicated roles. Treat the session digest as a credential. Never accept it from a JSON field or expose it in logs. Session revocation, teacher removal and withdrawal take effect for the next authorization check.


## Indexes and access paths

Primary and unique keys already have indexes. Additional B-tree indexes follow the filters and ordering used by the UI. Keep partial predicates explicit in query templates and compare dates to a bound cohort-local day. Time-dependent eligibility is evaluated at read time.

| Workload | Index or key | Query shape |
| --- | --- | --- |
| Family home and classroom gate | `learners_family`, `enrollment_history`, partial unique `enrollment_live` | Family → children → latest enrollments. Only pending, needs-action and confirmed occupy the single active slot |
| Teacher assignments and seat count | `cohort_teachers` PK, `cohort_teachers_roster`, `enrollment_queue` | Membership in either direction. Cohort, status, submission time and ID for non-drafts. Count the three seat-holding states |
| Credential lookup and cleanup | Digest keys, `magic_link_current`, `classroom_code_current`, expiry indexes | One unconsumed, unrevoked credential per owner. Check expiry separately. Revoke stale rows before replacement |
| Calendar and joins | `lesson_calendar`, `lesson_joins`, `lesson_register`, progress PK | Seek by cohort, start instant and ID. Filter small cohort windows by track/publication. Reverse lookup of joined learners per lesson |
| Story calendar, archive and unread filter | Unique `story_slot`, `story_series`, unique cohort/slug, read PK | Reviewed and scheduled rows reserve the date. Filter scheduled rows by day, seek series parts, use `NOT EXISTS` for unread |
| Practice resume | `round_current`, `round_history`, question position key, answer PK | Locate active or latest round, fetch ordered questions and join answers by question key |
| Drafts, attempts and feedback | Work PK, unique attempt number, `attempt_pending`, `review_queue`, `review_history`, `feedback_unseen` | One outstanding submission. Oldest pending per cohort. Full history by time. Unseen reviews per student |
| Grades and attendance | `grade_book`, `mark_homework`, `mark_quiz`, `mark_participation`, report week key, `reading_history` | Week range per enrollment, one current mark per generated source, one participation entry per class, latest check |
| Chat inbox and messages | `teacher_inbox`, unique enrollment/teacher, `learners_family`, `enrollment_history`, message PK, `chat_unread` | Teacher by recent activity. Family through owned enrollments. Thread paging by sequence. Opposite-sender unread range |
| Payment verification | `transfer_current`, unique attachment ID and enrollment-event key | Current verified account per group, family evidence by file ID and at most one confirmation |
| Teacher uploads and student library | `library_author`, `material_audience`, unique target tuple, library file PK and unique asset ID | Author by newest upload. Cohort or class to item and reverse. File to publication for independent grant checks |
| Inspection and removal | `scan_queue`, `asset_purge` | Claim due pending jobs or eligible removals by time and ID in bounded batches |
| Workers and support | `email_due`, `asset_cleanup`, `material_asset`, `story_asset`, unique recording ID, `receipt_expiry`, `audit_resource` | Claim due mail, reconcile objects against references, expire receipts and trace changes by resource |

Initially filter name and email substrings within authorized groups. Escape wildcard characters and bind the search string. Use the unique reference key for exact lookups. A leading-wildcard search cannot rely on an ordinary B-tree. Consider trigram indexes only if measured search cost warrants the extra storage and write load. Multi-cohort lists may need a final merge or sort. Avoid indexing every status or flag separately.

Example second page of the default review queue, with teacher identity bound from the session. Omit the tuple comparison on page one.

```sql
SELECT a.id, a.assignment_id, a.enrollment_id, a.submitted_at
FROM rawda.attempts AS a
JOIN rawda.cohort_teachers AS ct ON ct.cohort_id = a.cohort_id
JOIN rawda.teachers AS t ON t.id = ct.teacher_id
WHERE t.id = $1 AND t.disabled_at IS NULL AND a.cohort_id = $2
  AND a.reviewed_at IS NULL
  AND (a.submitted_at, a.id) > ($3::timestamptz, $4::uuid)
ORDER BY a.submitted_at, a.id
LIMIT $5;
```

Run `ANALYZE` after representative imports. Check `EXPLAIN (ANALYZE, BUFFERS)` on safe reads with realistic status distributions and both small and large cohorts. Inspect rows removed, heap reads, sort spills, p95 latency and write cost. A small table scan can be appropriate. Reassess unindexed reverse foreign-key paths before introducing bulk deletion or archival.

## Write protocol

Use short `READ COMMITTED` transactions. Set request-scoped lock and statement timeouts, initially 2 s and 5 s. Perform no network calls while holding database locks. Enforce writes through server services. Use a separate schema owner and restrict the runtime role to required operations, with insert-only audit access and no schema changes.

1. Authenticate, validate and authorize. For retriable creates and commands such as submit, confirm, feedback, practice events and publish, require a UUID `Idempotency-Key`. Scope it to role plus family, teacher or student enrollment ID. Hash the method, canonical path, normalized payload and preconditions.
2. Insert a receipt with `ON CONFLICT DO NOTHING`. On contention, read the committed receipt in the next statement. Reauthorize before replay. Reject a changed hash with `409 key_reused`. Replay an identical command's original success status and minimal result, even if its original version is now stale. Never put credentials, signed URLs or private text in receipts. Auth exchanges, grant issuance and join URLs use fresh authorization and no receipt replay.
3. Lock affected rows in a consistent order and compare versions. Use `UPDATE … SET version = version + 1 … WHERE id = $1 AND version = $2 RETURNING …` for editable records. Set `updated_at` explicitly where present. Reject stale writes. For assignment work, create the parent on first write with conflict handling and lock it before checking draft or attempt state.
4. Commit data, history, sensitive-change audit, any outbox entry and the completed receipt together. Roll back the entire transaction on failure. Send success only after commit. Retain receipts for 24 hours. Beyond that window, fetch current state before sending a new command. Keep domain uniqueness checks permanently.

### Last-seat transaction

Lock the authorized enrollment first. Verify draft status, expected version and selected cohort. Lock that cohort in a **separate statement before counting**. Every operation changing seat usage follows the same order, including staff cancellation. A capacity edit locks the cohort and refuses a decrease below occupied seats. The following fragment uses `$1` for the verified enrollment ID and `$2` for its selected cohort ID. Execute within the write protocol and roll back on any missing or failed check.

```sql
SELECT c.id, c.closed, c.capacity, c.fee_cents, c.currency, c.time_zone
FROM rawda.cohorts AS c
JOIN rawda.enrollments AS e ON e.cohort_id = c.id
WHERE e.id = $1 AND c.id = $2 FOR UPDATE OF c;

-- After acquiring the lock, the next statement sees the previous holder's commit.
UPDATE rawda.enrollments AS e
SET status = 'pending', submitted_at = statement_timestamp(),
    payment_deadline = (statement_timestamp() AT TIME ZONE c.time_zone)::date + 3,
    version = e.version + 1
FROM rawda.cohorts AS c
WHERE e.id = $1 AND e.status = 'draft' AND e.cohort_id = c.id AND c.id = $2
  AND NOT c.closed AND (e.amount_cents, e.currency) = (c.fee_cents, c.currency)
  AND (SELECT count(*) FROM rawda.enrollments AS held
       WHERE held.cohort_id = c.id
         AND held.status IN ('pending','needs_action','confirmed')) < c.capacity
RETURNING e.id, e.reference, e.version, e.payment_deadline;
```

Only a returned row permits the `submitted` event. Distinguish closed/full from changed fee using the locked data. The partial unique index catches competing drafts for one learner in different groups. Confirmation changes a held seat's status without consuming another seat.

### Other atomic operations

- **Credentials.** Serialize issuance per enrollment or normalized role/email. Revoke the prior credential and enqueue new mail atomically. Consume with a conditional update requiring digest match, `consumed_at IS NULL`, `revoked_at IS NULL` and `expires_at > clock_timestamp()`. Require exactly one returned row, recheck eligibility and insert the session before commit. Only then set the cookie. If the response is lost, check the session or issue a fresh credential.
- **Practice.** Lock the practice when allocating the next revision. Lock the round for each event, verify its current question, version and open state. A check updates the answer, vocabulary and last activity together. OR new evidence into vocabulary flags. Count assisted items only when not independent. On completion award 2 per first-try correct answer without hints, 1 per other correct answer, 0 otherwise. Compare fractions by cross multiplication and replace a quiz mark only on improvement. Restart closes an unfinished round before inserting its successor.
- **Assignment and review.** Lock work before the latest attempt. Recheck release, due date, revision permission and version. Lock the recording asset if applicable. Allocate the next number under that lock, insert the attempt, clear draft fields, advance work version and update last activity. Feedback locks in the same order, updates only an unreviewed attempt, upserts one homework mark, and increments work version. A late autosave must fail instead of resurrecting a submitted draft.
- **Progress and reports.** Preserve first join and read times with conditional upserts. Completion edits touch only `completed_at`. Mark feedback seen only when reviewed and unseen. For report publication read eligible marks consistently, validate comments and upsert on `(enrollment_id, week)` with a version check. Audit grade changes, deletion and republication.

### Database failures

| SQLSTATE | Handling |
| --- | --- |
| `23505` | Map known constraint names to specific conflicts, e.g. `story_slot` → `story_slot_taken`, `enrollment_live` → `active_enrollment`. Roll back before querying for an authorized conflicting record. Retry random credential collisions with new values |
| `23503`, `23514`, `23502` | Recheck the scoped parent or map known invalid input to `404`, `409` or `422`. Unrecognized invariant failures are internal errors |
| `40001`, `40P01` | Retry the entire transaction at most twice with jitter and the same key, subject to request deadline |
| `55P03`, `57014`, connection failure | Release the connection safely. Return `503` for temporary contention or dependency failure. Resolve ambiguous commits from receipts before retrying |

Do not leak constraint names to clients. Log request ID, route template, duration, error class and retry count. Alert on repeated 5xx responses, pool saturation, deadlocks, old pending outbox jobs, failed backups and object reconciliation failures.

## Persistence and recovery

- **Durability.** Keep durable PostgreSQL storage, WAL and synchronous commit enabled. Encrypt disks, backups and object storage. Use TLS for remote connections. Size each instance's pool against the shared connection budget. Never fall back to local fixtures or reseed on a database error.
- **Email.** Encrypt the queued message for the worker using a key outside PostgreSQL. Claim due rows with `FOR UPDATE SKIP LOCKED`, set a lease ID and advance `available_at` before committing. Send outside the transaction using the link ID as provider deduplication key. Skip consumed, expired or revoked links. Fence completion by lease ID, erase sealed data on terminal outcome and bound retry delays by link expiry. A crashed worker's lease expires for redelivery.
- **File scanning.** Bind the immutable object version on upload completion and set `scan_due_at` on the pending asset. Claim due rows using `FOR UPDATE SKIP LOCKED`, set a fresh `scan_lease`, increment attempts and advance the due time past the lease. Commit before scanning. Finalize only if the lease and object version still match. Clear lease and due time on ready or rejected. A worker crash leaves a recoverable job.
- **Removal.** Set `purge_after` for abandoned uploads at 24 hours. Under an asset lock recheck all references in `message_files`, `library_files`, `materials`, `stories` and `attempts`. Clear the orphan deadline when attached. Schedule withdrawn or superseded files separately. Apply retention holds before deletion. Mark deleted and clear scan fields before purging object versions and previews. Set `purged_at` only after removal succeeds. Retry failed purges without restoring access. Keep required evidence metadata even after permitted byte deletion.
- **Retention.** Batch-purge expired credentials, sessions and receipts after their validity window. Keep submitted work, payment evidence and audit events out of routine cleanup. Define separate approved retention and hold rules for chats, payment evidence and course files before launch. Agree on learner-data retention and deletion windows before collecting real data. A deletion workflow must cover SQL, object versions, logs and restored backups. Avoid collecting personal data in free-form operational logs.
- **Backups.** Proposed production targets are a 15-minute recovery point and a four-hour recovery time. Take daily encrypted backups with continuous WAL archiving and a 30-day restore window. Retain object versions for at least the same window. Test restoration monthly in isolation, with mail and cleanup workers paused. Verify checksums, seat totals, grade sources and file references. Reapply deletions and revocations, invalidate sessions and credentials, suppress restored outbox mail, then reopen traffic. Measure actual loss and elapsed recovery time.
- **Migrations.** Treat [schema.sql](schema.sql) as a one-time baseline. Use numbered, reviewed migrations with checksums thereafter. Add compatible columns first, backfill in bounded batches, validate constraints, switch readers, then remove old fields after the rollback window. Build new large indexes concurrently outside a transaction. Roll back application releases to a compatible version and forward-fix data migrations. Rehearse destructive changes on a restored copy.

## Verification

Use a new disposable PostgreSQL 16 database. From the repository root, set `TEST_DATABASE_URL` to that database and run the following commands. The baseline commits a new `rawda` schema. The checks roll back their rows, though sequence values advance.

```sh
psql -X -v ON_ERROR_STOP=1 "${TEST_DATABASE_URL:?set a disposable database URL}" -f docs/schema.sql
psql -X -v ON_ERROR_STOP=1 "${TEST_DATABASE_URL:?set a disposable database URL}" -f docs/schema-checks.sql
```

The second script must end in `ROLLBACK` with exit code zero. It checks active enrollment uniqueness, code consumption, session identity, cross-cohort isolation, story slots, duplicate reads, practice state, review completeness, pending attempts and marks. It also forces deferred checks before rollback, tests two attachments on one message, rejects cross-thread and cross-enrollment evidence, and checks parent, student, teacher, colleague and unrelated family access. Material tests cover multiple destinations, overlapping grants, draft or cancelled lessons, revocation, scan rejection and withdrawal. The SQL checks do not exercise a running API, scanner or bucket.

For a concurrency check, create two drafts for different learners targeting a one-seat cohort. In session A acquire the draft and cohort locks and pause. In B lock the other draft and request the same cohort lock. Commit A's reservation, then continue B. Expect B's guarded update to return zero rows, one pending seat, one unchanged draft and one submission event when running through the service. Repeat with A rolled back and expect B to succeed.
