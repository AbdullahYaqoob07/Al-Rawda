-- Al Rawda reference schema, PostgreSQL 16. Apply once to an empty database.
-- See database-schema.md for write protocols and application-level checks.
BEGIN;
CREATE SCHEMA rawda;
SET LOCAL search_path = rawda, pg_catalog;

CREATE DOMAIN track AS text CHECK (VALUE IN ('arabic','quran'));
CREATE DOMAIN pilot_week AS smallint CHECK (VALUE BETWEEN 1 AND 4);
CREATE DOMAIN currency_code AS text CHECK (VALUE ~ '^[A-Z]{3}$');
CREATE DOMAIN digest32 AS bytea CHECK (octet_length(VALUE) = 32);

CREATE TABLE families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
  adult_name text NOT NULL DEFAULT '',
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
  name text NOT NULL,
  disabled_at timestamptz
);

CREATE TABLE learners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 30),
  age_band text NOT NULL CHECK (age_band IN ('8-9','10-12')),
  version bigint NOT NULL DEFAULT 1
);
CREATE INDEX learners_family ON learners (family_id, id);

CREATE TABLE cohorts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  schedule text NOT NULL,
  time_zone text NOT NULL DEFAULT 'America/New_York',
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  access_period text NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  closed boolean NOT NULL DEFAULT false,
  fee_cents integer NOT NULL CHECK (fee_cents >= 0),
  currency currency_code NOT NULL
);

CREATE TABLE cohort_teachers (
  teacher_id uuid NOT NULL REFERENCES teachers,
  cohort_id uuid NOT NULL REFERENCES cohorts,
  PRIMARY KEY (teacher_id, cohort_id)
);
CREATE INDEX cohort_teachers_roster ON cohort_teachers (cohort_id, teacher_id);

CREATE SEQUENCE reference_no START 1061;
CREATE TABLE enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE DEFAULT ('AR-' || nextval('reference_no')),
  learner_id uuid NOT NULL REFERENCES learners,
  cohort_id uuid REFERENCES cohorts,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','pending','needs_action','confirmed','cancelled')),
  amount_cents integer CHECK (amount_cents >= 0),
  currency currency_code,
  access_note text NOT NULL DEFAULT '' CHECK (char_length(access_note) <= 300),
  issue text,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  payment_deadline date,
  confirmed_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  UNIQUE (id, cohort_id),
  CHECK (num_nonnulls(cohort_id, amount_cents, currency) IN (0,3)),
  CHECK ((status = 'draft' AND submitted_at IS NULL AND payment_deadline IS NULL)
      OR (status <> 'draft' AND cohort_id IS NOT NULL AND submitted_at IS NOT NULL AND payment_deadline IS NOT NULL)),
  CHECK ((status = 'confirmed') = (confirmed_at IS NOT NULL)),
  CHECK ((status = 'needs_action') = (issue IS NOT NULL)),
  CHECK (issue IS NULL OR btrim(issue) <> '')
);
CREATE UNIQUE INDEX enrollment_live ON enrollments (learner_id)
  WHERE status IN ('pending','needs_action','confirmed');
CREATE INDEX enrollment_history ON enrollments (learner_id, created_at DESC, id DESC);
CREATE INDEX enrollment_queue ON enrollments (cohort_id, status, submitted_at, id)
  WHERE status <> 'draft';

-- Retain submitted enrollments. Draft discard removes only that draft's history.
CREATE TABLE enrollment_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enrollment_id uuid NOT NULL REFERENCES enrollments ON DELETE CASCADE,
  event text NOT NULL CHECK (event IN ('started','submitted','correction','confirmed','cancelled')),
  teacher_id uuid REFERENCES teachers,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((event IN ('correction','confirmed','cancelled')) = (teacher_id IS NOT NULL))
);
CREATE UNIQUE INDEX enrollment_event_once ON enrollment_events (enrollment_id, event);

CREATE TABLE magic_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash digest32 NOT NULL UNIQUE,
  email text NOT NULL CHECK (email = lower(btrim(email)) AND email <> ''),
  role text NOT NULL CHECK (role IN ('family','teacher')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
  consumed_at timestamptz,
  revoked_at timestamptz,
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '15 minutes')
);
CREATE UNIQUE INDEX magic_link_current ON magic_links (role, email)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;
CREATE INDEX magic_link_expiry ON magic_links (expires_at);

CREATE TABLE classroom_codes (
  code_hash digest32 PRIMARY KEY,
  enrollment_id uuid NOT NULL REFERENCES enrollments,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 minutes',
  consumed_at timestamptz,
  revoked_at timestamptz,
  CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '30 minutes')
);
CREATE UNIQUE INDEX classroom_code_current ON classroom_codes (enrollment_id)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;
CREATE INDEX classroom_code_expiry ON classroom_codes (expires_at);

-- The single populated FK determines the role. Students are bound to one enrollment.
CREATE TABLE sessions (
  token_hash digest32 PRIMARY KEY,
  family_id uuid REFERENCES families,
  teacher_id uuid REFERENCES teachers,
  enrollment_id uuid REFERENCES enrollments,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '12 hours',
  revoked_at timestamptz,
  CHECK (num_nonnulls(family_id, teacher_id, enrollment_id) = 1),
  CHECK (expires_at > created_at)
);
CREATE INDEX session_expiry ON sessions (expires_at);
CREATE INDEX session_student ON sessions (enrollment_id) WHERE enrollment_id IS NOT NULL;

-- One private conversation per submitted enrollment and chosen teacher.
-- Resolve the family via enrollment -> learner, even before payment confirmation.
CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES enrollments,
  teacher_id uuid NOT NULL REFERENCES teachers,
  last_seq bigint NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  family_read_seq bigint NOT NULL DEFAULT 0 CHECK (family_read_seq BETWEEN 0 AND last_seq),
  teacher_read_seq bigint NOT NULL DEFAULT 0 CHECK (teacher_read_seq BETWEEN 0 AND last_seq),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (enrollment_id, teacher_id),
  UNIQUE (id, enrollment_id)
);
CREATE INDEX teacher_inbox ON conversations (teacher_id, updated_at DESC, id DESC);

-- Only the operations role publishes verified instructions. A chat links to the
-- current version, so older messages never serve superseded bank details.
CREATE TABLE transfer_instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid NOT NULL REFERENCES cohorts,
  sealed_details bytea NOT NULL CHECK (octet_length(sealed_details) > 0),
  key_id text NOT NULL CHECK (btrim(key_id) <> ''),
  activated_at timestamptz NOT NULL DEFAULT now(),
  retired_at timestamptz CHECK (retired_at >= activated_at)
);
CREATE UNIQUE INDEX transfer_current ON transfer_instructions (cohort_id) WHERE retired_at IS NULL;

CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid REFERENCES cohorts,
  enrollment_id uuid,
  teacher_id uuid REFERENCES teachers,
  conversation_id uuid REFERENCES conversations,
  sender text CHECK (sender IN ('family','teacher')),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 180),
  purpose text NOT NULL CHECK (purpose IN ('recording','material','narration','chat','library')),
  object_key text NOT NULL UNIQUE,
  object_version text,
  media_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  sha256 digest32,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','ready','rejected','deleted')),
  scan_due_at timestamptz,
  scan_lease uuid,
  scan_attempts integer NOT NULL DEFAULT 0 CHECK (scan_attempts >= 0),
  purge_after timestamptz,
  purged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (enrollment_id, cohort_id) REFERENCES enrollments (id, cohort_id),
  UNIQUE (id, enrollment_id),
  UNIQUE (id, cohort_id),
  UNIQUE (id, conversation_id, sender),
  UNIQUE (id, teacher_id, purpose),
  CHECK ((purpose IN ('recording','material','narration')) = (cohort_id IS NOT NULL)),
  CHECK ((purpose IN ('material','narration','library')) = (teacher_id IS NOT NULL)),
  CHECK ((purpose = 'chat') = (conversation_id IS NOT NULL)),
  CHECK ((purpose = 'chat') = (sender IS NOT NULL)),
  CHECK ((purpose = 'recording') = (enrollment_id IS NOT NULL)),
  CHECK (purpose NOT IN ('recording','chat') OR size_bytes <= 10485760),
  CHECK (purpose <> 'library' OR size_bytes <= 26214400),
  CHECK (purpose <> 'chat' OR media_type IN (
    'image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf',
    'text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')),
  CHECK (state <> 'ready' OR (sha256 IS NOT NULL AND nullif(btrim(object_version),'') IS NOT NULL)),
  CHECK (scan_due_at IS NULL OR (state='pending' AND object_version IS NOT NULL)),
  CHECK (scan_lease IS NULL OR scan_due_at IS NOT NULL),
  CHECK (purged_at IS NULL OR state='deleted')
);
CREATE INDEX asset_cleanup ON assets (created_at, id) WHERE state <> 'deleted';
CREATE INDEX scan_queue ON assets (scan_due_at, id) WHERE state='pending' AND scan_due_at IS NOT NULL;
CREATE INDEX asset_purge ON assets (purge_after, id) WHERE purged_at IS NULL AND purge_after IS NOT NULL;

CREATE TABLE chat_messages (
  id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  enrollment_id uuid NOT NULL,
  seq bigint NOT NULL CHECK (seq > 0),
  sender text NOT NULL CHECK (sender IN ('family','teacher')),
  kind text NOT NULL DEFAULT 'message' CHECK (kind IN ('message','bank_request','bank_details','payment_proof')),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 4000),
  file_count smallint NOT NULL DEFAULT 0 CHECK (file_count BETWEEN 0 AND 6),
  sent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (conversation_id, seq),
  FOREIGN KEY (conversation_id, enrollment_id) REFERENCES conversations (id, enrollment_id),
  UNIQUE (conversation_id, seq, enrollment_id, sender),
  CHECK (kind <> 'message' OR body ~ '[^[:space:]]' OR file_count > 0),
  CHECK (kind <> 'payment_proof' OR (sender = 'family' AND file_count > 0)),
  CHECK (kind <> 'bank_request' OR (sender = 'family' AND file_count = 0)),
  CHECK (kind <> 'bank_details' OR (sender = 'teacher' AND file_count = 0))
);
CREATE INDEX chat_unread ON chat_messages (conversation_id, sender, seq);
CREATE TABLE message_files (
  conversation_id uuid NOT NULL,
  seq bigint NOT NULL,
  enrollment_id uuid NOT NULL,
  sender text NOT NULL,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 6),
  asset_id uuid UNIQUE NOT NULL,
  PRIMARY KEY (conversation_id, seq, position),
  FOREIGN KEY (conversation_id, seq, enrollment_id, sender)
    REFERENCES chat_messages (conversation_id, seq, enrollment_id, sender),
  FOREIGN KEY (asset_id, conversation_id, sender) REFERENCES assets (id, conversation_id, sender),
  UNIQUE (asset_id, enrollment_id, sender)
);
ALTER TABLE enrollment_events
  ADD COLUMN evidence_id uuid,
  ADD COLUMN evidence_sender text GENERATED ALWAYS AS ('family'::text) STORED,
  ADD FOREIGN KEY (evidence_id, enrollment_id, evidence_sender) REFERENCES message_files (asset_id, enrollment_id, sender),
  ADD CHECK (evidence_id IS NULL OR event IN ('correction','confirmed'));

CREATE TABLE lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid NOT NULL REFERENCES cohorts,
  track track NOT NULL,
  week pilot_week NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 90),
  objective text NOT NULL CHECK (char_length(btrim(objective)) >= 10),
  starts_at timestamptz NOT NULL,
  previous_start timestamptz,
  duration_min smallint NOT NULL CHECK (duration_min BETWEEN 15 AND 120),
  meeting_url text NOT NULL CHECK (meeting_url ~ '^https://meet[.]google[.]com/[^/?#[:space:]]+'),
  session_state text NOT NULL DEFAULT 'scheduled'
    CHECK (session_state IN ('scheduled','open','completed','cancelled','rescheduled')),
  recap text NOT NULL DEFAULT '' CHECK (char_length(recap) <= 1200),
  activity text NOT NULL DEFAULT '' CHECK (char_length(activity) <= 600),
  replay text NOT NULL DEFAULT 'none' CHECK (replay IN ('none','unavailable')),
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1,
  UNIQUE (id, cohort_id),
  CHECK (session_state <> 'rescheduled' OR previous_start IS NOT NULL)
);
CREATE INDEX lesson_calendar ON lessons (cohort_id, starts_at, id);

CREATE TABLE materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL,
  cohort_id uuid NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  label text NOT NULL,
  body text[],
  asset_id uuid,
  FOREIGN KEY (lesson_id, cohort_id) REFERENCES lessons (id, cohort_id) ON DELETE CASCADE,
  FOREIGN KEY (asset_id, cohort_id) REFERENCES assets (id, cohort_id),
  UNIQUE (lesson_id, position),
  CHECK (num_nonnulls(body, asset_id) = 1 AND (body IS NULL OR cardinality(body) > 0))
);
CREATE INDEX material_asset ON materials (asset_id) WHERE asset_id IS NOT NULL;

-- Standalone uploads are distinct from the lesson editor's inline materials.
CREATE TABLE library_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES teachers,
  track track,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 600),
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  UNIQUE (id, teacher_id)
);
CREATE TABLE library_files (
  item_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 10),
  asset_id uuid NOT NULL UNIQUE,
  purpose text GENERATED ALWAYS AS ('library'::text) STORED,
  PRIMARY KEY (item_id, position),
  FOREIGN KEY (item_id, teacher_id) REFERENCES library_items (id, teacher_id),
  FOREIGN KEY (asset_id, teacher_id, purpose) REFERENCES assets (id, teacher_id, purpose)
);
CREATE INDEX library_author ON library_items (teacher_id, published_at DESC, id DESC);
CREATE TABLE material_targets (
  item_id uuid NOT NULL REFERENCES library_items ON DELETE CASCADE,
  cohort_id uuid NOT NULL REFERENCES cohorts,
  lesson_id uuid, -- NULL grants cohort-wide visibility
  FOREIGN KEY (lesson_id, cohort_id) REFERENCES lessons (id, cohort_id),
  UNIQUE NULLS NOT DISTINCT (item_id, cohort_id, lesson_id)
);
CREATE INDEX material_audience ON material_targets (cohort_id, lesson_id, item_id);

-- Validate aggregate shape at commit so a single transaction can insert the
-- parent and then its ordered children. The service locks the parent on edits.
CREATE FUNCTION check_message_files() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, rawda AS $$
DECLARE
  thread uuid := CASE WHEN TG_OP='DELETE' THEN OLD.conversation_id ELSE NEW.conversation_id END;
  n bigint := CASE WHEN TG_OP='DELETE' THEN OLD.seq ELSE NEW.seq END;
BEGIN
  IF TG_OP='UPDATE' AND (OLD.conversation_id,OLD.seq) IS DISTINCT FROM (NEW.conversation_id,NEW.seq) THEN
    RAISE EXCEPTION 'cannot move a message or attachment' USING ERRCODE='23514';
  END IF;
  IF EXISTS (SELECT FROM chat_messages m WHERE m.conversation_id=thread AND m.seq=n
             AND m.file_count <> (SELECT count(*) FROM message_files f WHERE f.conversation_id=thread AND f.seq=n)) THEN
    RAISE EXCEPTION 'attachment count mismatch' USING ERRCODE='23514', CONSTRAINT='message_file_count';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER message_complete AFTER INSERT OR UPDATE ON chat_messages
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_message_files();
CREATE CONSTRAINT TRIGGER attachments_complete AFTER INSERT OR UPDATE OR DELETE ON message_files
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_message_files();

CREATE FUNCTION check_library_item() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, rawda AS $$
DECLARE
  item uuid;
BEGIN
  IF TG_TABLE_NAME='library_items' THEN
    item := NEW.id;
  ELSE
    IF TG_OP='UPDATE' AND OLD.item_id IS DISTINCT FROM NEW.item_id THEN
      RAISE EXCEPTION 'cannot move a file or target' USING ERRCODE='23514';
    END IF;
    item := CASE WHEN TG_OP='DELETE' THEN OLD.item_id ELSE NEW.item_id END;
  END IF;
  IF EXISTS (SELECT FROM library_items i WHERE i.id=item AND i.withdrawn_at IS NULL)
     AND (NOT EXISTS (SELECT FROM library_files f WHERE f.item_id=item)
       OR NOT EXISTS (SELECT FROM material_targets t WHERE t.item_id=item)) THEN
    RAISE EXCEPTION 'missing file or audience' USING ERRCODE='23514', CONSTRAINT='library_item_incomplete';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER library_complete AFTER INSERT OR UPDATE ON library_items
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_library_item();
CREATE CONSTRAINT TRIGGER library_files_complete AFTER INSERT OR UPDATE OR DELETE ON library_files
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_library_item();
CREATE CONSTRAINT TRIGGER targets_complete AFTER INSERT OR UPDATE OR DELETE ON material_targets
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_library_item();

-- Filter enrollment_id by authenticated student session for every list or download.
CREATE VIEW student_materials AS
SELECT DISTINCT e.id AS enrollment_id, i.id AS item_id
FROM enrollments e
JOIN material_targets t ON t.cohort_id = e.cohort_id
JOIN library_items i ON i.id = t.item_id AND i.withdrawn_at IS NULL
LEFT JOIN lessons l ON l.id = t.lesson_id AND l.cohort_id = e.cohort_id
WHERE e.status = 'confirmed'
  AND EXISTS (SELECT FROM library_files f JOIN assets a ON a.id=f.asset_id
              WHERE f.item_id=i.id AND a.state='ready')
  AND (t.lesson_id IS NULL OR (l.published_at IS NOT NULL AND l.session_state <> 'cancelled'));

-- Session digests come from the server, never from request parameters.
-- These invoker-rights helpers are for the service role only.
CREATE FUNCTION chat_scope(session_digest bytea)
RETURNS TABLE(conversation_id uuid, participant text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, rawda
AS $$
  WITH actor AS (
    SELECT family_id, teacher_id FROM sessions
    WHERE token_hash = session_digest AND revoked_at IS NULL AND expires_at > statement_timestamp()
  ), candidates AS (
    SELECT c.id, c.teacher_id, c.enrollment_id, 'family' AS participant
    FROM actor s JOIN learners l ON l.family_id=s.family_id
    JOIN enrollments e ON e.learner_id=l.id JOIN conversations c ON c.enrollment_id=e.id
    UNION ALL
    SELECT c.id, c.teacher_id, c.enrollment_id, 'teacher'
    FROM actor s JOIN conversations c ON c.teacher_id=s.teacher_id
  )
  SELECT c.id, c.participant FROM candidates c
  JOIN enrollments e ON e.id=c.enrollment_id
  JOIN teachers t ON t.id=c.teacher_id AND t.disabled_at IS NULL
  JOIN cohort_teachers ct ON ct.teacher_id=c.teacher_id AND ct.cohort_id=e.cohort_id
  WHERE e.status IN ('pending','needs_action','confirmed')
$$;
REVOKE ALL ON FUNCTION chat_scope(bytea) FROM PUBLIC;

CREATE FUNCTION shared_file(session_digest bytea, file_id uuid)
RETURNS TABLE(object_key text, object_version text, media_type text, display_name text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, rawda
AS $$
  SELECT a.object_key, a.object_version, a.media_type, a.display_name
  FROM assets a
  JOIN sessions s ON s.token_hash = session_digest
  WHERE a.id = file_id AND a.state = 'ready'
    AND s.revoked_at IS NULL AND s.expires_at > statement_timestamp()
    AND (
      EXISTS (
        SELECT FROM message_files mf
        JOIN chat_scope(session_digest) cs ON cs.conversation_id = mf.conversation_id
        WHERE mf.asset_id = a.id
      )
      OR EXISTS (
        SELECT FROM library_files f JOIN library_items i ON i.id = f.item_id
        WHERE f.asset_id = a.id AND i.withdrawn_at IS NULL AND (
          EXISTS (SELECT FROM student_materials sm
                  WHERE sm.item_id = i.id AND sm.enrollment_id = s.enrollment_id)
          OR (s.teacher_id = i.teacher_id
              AND EXISTS (SELECT FROM teachers t WHERE t.id = s.teacher_id AND t.disabled_at IS NULL)
              AND EXISTS (SELECT FROM material_targets mt WHERE mt.item_id = i.id)
              AND NOT EXISTS (
                SELECT FROM material_targets mt WHERE mt.item_id = i.id
                  AND NOT EXISTS (SELECT FROM cohort_teachers ct
                                  WHERE ct.teacher_id = s.teacher_id AND ct.cohort_id = mt.cohort_id)
              ))
        )
      )
    )
$$;
REVOKE ALL ON FUNCTION shared_file(bytea, uuid) FROM PUBLIC;

CREATE TABLE lesson_progress (
  enrollment_id uuid NOT NULL,
  cohort_id uuid NOT NULL,
  lesson_id uuid NOT NULL,
  joined_at timestamptz,
  completed_at timestamptz,
  attendance text CHECK (attendance IN ('present','late','absent','excused')),
  minutes_late smallint CHECK (minutes_late > 0),
  register_note text,
  taken_by uuid REFERENCES teachers,
  taken_at timestamptz,
  CHECK (num_nonnulls(attendance, taken_by, taken_at) IN (0,3)),
  CHECK (minutes_late IS NULL OR attendance IS NOT DISTINCT FROM 'late'),
  CHECK (register_note IS NULL OR attendance IS NOT NULL),
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (enrollment_id, lesson_id),
  FOREIGN KEY (enrollment_id, cohort_id) REFERENCES enrollments (id, cohort_id),
  FOREIGN KEY (lesson_id, cohort_id) REFERENCES lessons (id, cohort_id)
);
CREATE INDEX lesson_joins ON lesson_progress (lesson_id, enrollment_id) WHERE joined_at IS NOT NULL;
CREATE INDEX lesson_register ON lesson_progress (lesson_id, enrollment_id) WHERE attendance IS NOT NULL;

CREATE TABLE stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid NOT NULL REFERENCES cohorts,
  slug text NOT NULL CHECK (slug <> '' AND slug <> 'today'),
  title text NOT NULL CHECK (char_length(btrim(title)) >= 3),
  series_key text,
  series_name text,
  part integer CHECK (part > 0),
  release_date date,
  status text NOT NULL CHECK (status IN ('draft','reviewed','scheduled')),
  paragraphs text[] NOT NULL CHECK (cardinality(paragraphs) > 0),
  key_words jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(key_words) = 'array'),
  question text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  narration text NOT NULL DEFAULT 'none' CHECK (narration IN ('none','speech','file')),
  asset_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1,
  UNIQUE (id, cohort_id),
  UNIQUE (cohort_id, slug),
  FOREIGN KEY (asset_id, cohort_id) REFERENCES assets (id, cohort_id),
  CHECK ((narration = 'file') = (asset_id IS NOT NULL)),
  CHECK (num_nonnulls(series_key, series_name, part) IN (0,3)),
  CHECK (status = 'draft' OR (release_date IS NOT NULL AND char_length(btrim(question)) >= 10 AND btrim(reference) <> ''))
);
CREATE UNIQUE INDEX story_slot ON stories (cohort_id, release_date)
  WHERE status IN ('reviewed','scheduled');
CREATE INDEX story_series ON stories (cohort_id, series_key, part) WHERE series_key IS NOT NULL;
CREATE INDEX story_asset ON stories (asset_id) WHERE asset_id IS NOT NULL;

CREATE TABLE story_reads (
  enrollment_id uuid NOT NULL,
  cohort_id uuid NOT NULL,
  story_id uuid NOT NULL,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (enrollment_id, story_id),
  FOREIGN KEY (enrollment_id, cohort_id) REFERENCES enrollments (id, cohort_id),
  FOREIGN KEY (story_id, cohort_id) REFERENCES stories (id, cohort_id)
);

-- Practice IDs survive edits. Each round reads an immutable question revision.
CREATE TABLE practices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL UNIQUE,
  cohort_id uuid NOT NULL,
  UNIQUE (id, cohort_id),
  FOREIGN KEY (lesson_id, cohort_id) REFERENCES lessons (id, cohort_id)
);
CREATE TABLE practice_revisions (
  practice_id uuid NOT NULL REFERENCES practices,
  revision integer NOT NULL CHECK (revision > 0),
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (practice_id, revision)
);
CREATE TABLE questions (
  practice_id uuid NOT NULL,
  revision integer NOT NULL,
  question_key text NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  kind text NOT NULL CHECK (kind IN ('listen_match','picture_word','phrase_builder')),
  vocab_key text NOT NULL,
  prompt text NOT NULL,
  arabic text NOT NULL,
  translit text NOT NULL,
  meaning text NOT NULL,
  picture text,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) > 0),
  correct text[] NOT NULL CHECK (cardinality(correct) > 0),
  hint text NOT NULL,
  PRIMARY KEY (practice_id, revision, question_key),
  UNIQUE (practice_id, revision, position),
  FOREIGN KEY (practice_id, revision) REFERENCES practice_revisions,
  CHECK (kind = 'phrase_builder' OR cardinality(correct) = 1)
);
CREATE TABLE practice_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL,
  cohort_id uuid NOT NULL,
  practice_id uuid NOT NULL,
  revision integer NOT NULL,
  current_index integer NOT NULL DEFAULT 0 CHECK (current_index >= 0),
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  abandoned_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  UNIQUE (id, practice_id, revision),
  UNIQUE (id, enrollment_id, practice_id),
  FOREIGN KEY (practice_id, revision) REFERENCES practice_revisions,
  FOREIGN KEY (practice_id, cohort_id) REFERENCES practices (id, cohort_id),
  FOREIGN KEY (enrollment_id, cohort_id) REFERENCES enrollments (id, cohort_id),
  CHECK (num_nonnulls(completed_at, abandoned_at) <= 1)
);
CREATE UNIQUE INDEX round_current ON practice_rounds (enrollment_id, practice_id)
  WHERE completed_at IS NULL AND abandoned_at IS NULL;
CREATE INDEX round_history ON practice_rounds (enrollment_id, practice_id, started_at DESC, id DESC);

CREATE TABLE answers (
  round_id uuid NOT NULL,
  practice_id uuid NOT NULL,
  revision integer NOT NULL,
  question_key text NOT NULL,
  selection text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'unanswered' CHECK (status IN ('unanswered','incorrect','correct')),
  tries integer NOT NULL DEFAULT 0 CHECK (tries >= 0),
  hint_shown boolean NOT NULL DEFAULT false,
  hint_used boolean NOT NULL DEFAULT false,
  replays integer NOT NULL DEFAULT 0 CHECK (replays >= 0),
  independent boolean GENERATED ALWAYS AS (status = 'correct' AND tries = 1 AND NOT hint_used) STORED,
  PRIMARY KEY (round_id, question_key),
  FOREIGN KEY (round_id, practice_id, revision) REFERENCES practice_rounds (id, practice_id, revision),
  FOREIGN KEY (practice_id, revision, question_key) REFERENCES questions,
  CHECK (NOT hint_shown OR hint_used),
  CHECK (status = 'unanswered' OR (tries > 0 AND cardinality(selection) > 0))
);
CREATE TABLE vocabulary (
  enrollment_id uuid NOT NULL REFERENCES enrollments,
  vocab_key text NOT NULL,
  independent boolean NOT NULL DEFAULT false,
  hint_assisted boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (enrollment_id, vocab_key)
);

CREATE TABLE assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL UNIQUE,
  cohort_id uuid NOT NULL,
  title text NOT NULL,
  instructions text NOT NULL,
  example text,
  response_type text NOT NULL CHECK (response_type IN ('text','recording')),
  available_from date,
  due_date date,
  late_allowed boolean NOT NULL DEFAULT false,
  max_chars integer NOT NULL CHECK (max_chars > 0),
  UNIQUE (id, cohort_id),
  FOREIGN KEY (lesson_id, cohort_id) REFERENCES lessons (id, cohort_id),
  CHECK (due_date >= available_from)
);

-- Persistent parent row serializes autosaves and submission, even without a text draft.
CREATE TABLE assignment_work (
  enrollment_id uuid NOT NULL,
  cohort_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  draft_text text,
  saved_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (enrollment_id, assignment_id),
  UNIQUE (enrollment_id, assignment_id, cohort_id),
  FOREIGN KEY (enrollment_id, cohort_id) REFERENCES enrollments (id, cohort_id),
  FOREIGN KEY (assignment_id, cohort_id) REFERENCES assignments (id, cohort_id),
  CHECK ((draft_text IS NULL) = (saved_at IS NULL))
);

CREATE TABLE attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL,
  cohort_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  number integer NOT NULL CHECK (number > 0),
  response_text text NOT NULL DEFAULT '',
  recording_source text CHECK (recording_source IN ('recorded','uploaded','in_class')),
  recording_id uuid UNIQUE,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewer_id uuid REFERENCES teachers,
  reviewed_at timestamptz,
  next_step text CHECK (char_length(btrim(next_step)) BETWEEN 15 AND 400),
  revision_allowed boolean,
  score numeric(4,1) CHECK (score BETWEEN 0 AND 10 AND mod(score,0.5) = 0),
  feedback_seen_at timestamptz,
  UNIQUE (enrollment_id, assignment_id, number),
  FOREIGN KEY (enrollment_id, assignment_id, cohort_id) REFERENCES assignment_work (enrollment_id, assignment_id, cohort_id),
  FOREIGN KEY (recording_id, enrollment_id) REFERENCES assets (id, enrollment_id),
  CHECK ((coalesce(recording_source IN ('recorded','uploaded'), false)) = (recording_id IS NOT NULL)),
  CHECK (char_length(btrim(response_text)) >= 3 OR recording_source IS NOT NULL),
  CHECK (num_nonnulls(reviewer_id, reviewed_at, next_step, revision_allowed, score) IN (0,5)),
  CHECK (feedback_seen_at IS NULL OR reviewed_at IS NOT NULL)
);
CREATE UNIQUE INDEX attempt_pending ON attempts (enrollment_id, assignment_id) WHERE reviewed_at IS NULL;
CREATE INDEX review_queue ON attempts (cohort_id, submitted_at, id) WHERE reviewed_at IS NULL;
CREATE INDEX review_history ON attempts (cohort_id, submitted_at, id);
CREATE INDEX feedback_unseen ON attempts (enrollment_id, reviewed_at DESC)
  WHERE reviewed_at IS NOT NULL AND feedback_seen_at IS NULL;

CREATE TABLE reading_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES enrollments,
  teacher_id uuid NOT NULL REFERENCES teachers,
  checked_on date NOT NULL,
  private_level text NOT NULL,
  next_step text NOT NULL
);
CREATE INDEX reading_history ON reading_checks (enrollment_id, checked_on DESC, id DESC);

CREATE TABLE marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL,
  cohort_id uuid NOT NULL,
  track track NOT NULL,
  kind text NOT NULL CHECK (kind IN ('homework','quiz','recitation','participation')),
  title text NOT NULL CHECK (char_length(btrim(title)) >= 3),
  week pilot_week NOT NULL,
  assessed_on date NOT NULL,
  score numeric(9,2) NOT NULL,
  out_of numeric(9,2) NOT NULL CHECK (out_of > 0 AND out_of <> 'NaN'::numeric),
  comment text,
  lesson_id uuid,
  assignment_id uuid,
  attempt_number integer,
  practice_id uuid,
  round_id uuid,
  teacher_id uuid REFERENCES teachers,
  graded_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1,
  FOREIGN KEY (enrollment_id, cohort_id) REFERENCES enrollments (id, cohort_id),
  FOREIGN KEY (lesson_id, cohort_id) REFERENCES lessons (id, cohort_id),
  FOREIGN KEY (enrollment_id, assignment_id, attempt_number) REFERENCES attempts (enrollment_id, assignment_id, number),
  FOREIGN KEY (round_id, enrollment_id, practice_id) REFERENCES practice_rounds (id, enrollment_id, practice_id),
  CHECK (score BETWEEN 0 AND out_of),
  CHECK (kind <> 'quiz' OR track = 'arabic'),
  CHECK (kind <> 'recitation' OR track = 'quran'),
  CHECK ((assignment_id IS NULL) = (attempt_number IS NULL)),
  CHECK ((practice_id IS NULL) = (round_id IS NULL)),
  CHECK (assignment_id IS NULL OR (kind = 'homework' AND out_of = 10 AND lesson_id IS NOT NULL)),
  CHECK (practice_id IS NULL OR (kind = 'quiz' AND lesson_id IS NOT NULL)),
  CHECK ((teacher_id IS NULL) = (round_id IS NOT NULL)),
  CHECK (kind <> 'participation' OR lesson_id IS NOT NULL)
);
CREATE UNIQUE INDEX mark_homework ON marks (enrollment_id, assignment_id) WHERE assignment_id IS NOT NULL;
CREATE UNIQUE INDEX mark_quiz ON marks (enrollment_id, practice_id) WHERE practice_id IS NOT NULL;
CREATE UNIQUE INDEX mark_participation ON marks (enrollment_id, lesson_id) WHERE kind = 'participation';
CREATE INDEX grade_book ON marks (enrollment_id, week, assessed_on, graded_at, id);

CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES enrollments,
  week pilot_week NOT NULL,
  arabic text NOT NULL CHECK (char_length(btrim(arabic)) >= 10),
  quran text NOT NULL CHECK (char_length(btrim(quran)) >= 10),
  overall text NOT NULL CHECK (char_length(btrim(overall)) >= 10),
  teacher_id uuid NOT NULL REFERENCES teachers,
  published_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1,
  UNIQUE (enrollment_id, week)
);

CREATE TABLE last_activity (
  enrollment_id uuid PRIMARY KEY REFERENCES enrollments,
  cohort_id uuid NOT NULL,
  practice_id uuid,
  assignment_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (enrollment_id, cohort_id) REFERENCES enrollments (id, cohort_id),
  FOREIGN KEY (practice_id, cohort_id) REFERENCES practices (id, cohort_id),
  FOREIGN KEY (assignment_id, cohort_id) REFERENCES assignments (id, cohort_id),
  CHECK (num_nonnulls(practice_id, assignment_id) = 1)
);

-- One receipt per authenticated command. Store minimal response fields only.
CREATE TABLE receipts (
  actor_role text NOT NULL CHECK (actor_role IN ('teacher','family','student')),
  actor_id uuid NOT NULL,
  request_key uuid NOT NULL,
  request_hash digest32 NOT NULL,
  http_status smallint CHECK (http_status BETWEEN 200 AND 299),
  result jsonb,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  PRIMARY KEY (actor_role, actor_id, request_key),
  CHECK ((http_status IS NULL) = (result IS NULL))
);
CREATE INDEX receipt_expiry ON receipts (expires_at);

CREATE TABLE email_outbox (
  link_id uuid PRIMARY KEY REFERENCES magic_links ON DELETE CASCADE,
  sealed_message bytea,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  lease_id uuid,
  finished_at timestamptz,
  outcome text CHECK (outcome IN ('sent','expired','failed','revoked')),
  CHECK ((finished_at IS NULL) = (sealed_message IS NOT NULL)),
  CHECK ((finished_at IS NULL) = (outcome IS NULL))
);
CREATE INDEX email_due ON email_outbox (available_at, link_id) WHERE finished_at IS NULL;

CREATE TABLE audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id uuid NOT NULL,
  actor_role text NOT NULL CHECK (actor_role IN ('teacher','family','student','system')),
  actor_id uuid,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CHECK (actor_id IS NOT NULL OR actor_role = 'system')
);
CREATE INDEX audit_resource ON audit_events (resource_type, resource_id, occurred_at DESC, id DESC);
COMMIT;
