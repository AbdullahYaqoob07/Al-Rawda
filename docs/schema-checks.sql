-- Run after schema.sql in a disposable database. Fail on unexpected success,
-- wrong SQLSTATE or wrong constraint. Rollback leaves no test rows.
BEGIN;
SET LOCAL search_path = rawda, pg_catalog;
CREATE FUNCTION pg_temp.expect_error(stmt text, expected_state text, expected_name text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  actual_name text;
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS actual_name = CONSTRAINT_NAME;
    IF SQLSTATE <> expected_state OR (expected_name IS NOT NULL AND actual_name <> expected_name)
    THEN RAISE; END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'Expected SQLSTATE % from %', expected_state, stmt;
END $$;

DO $$
DECLARE
  fam uuid; teacher uuid; kid uuid; c uuid; other_c uuid; e uuid; l uuid; other_l uuid;
  a uuid; s uuid; p uuid; r uuid; work uuid;
  thread uuid; other_thread uuid; proof uuid; other_e uuid; shared uuid; item uuid;
  unrelated uuid; colleague uuid; receipt uuid;
  parent_session bytea := decode(repeat('01',32),'hex');
  staff_session bytea := decode(repeat('02',32),'hex');
  child_session bytea := decode(repeat('03',32),'hex');
  pending_session bytea := decode(repeat('04',32),'hex');
  unrelated_session bytea := decode(repeat('05',32),'hex');
  colleague_session bytea := decode(repeat('06',32),'hex');
  code bytea := decode(repeat('ab',32),'hex');
  changed integer;
BEGIN
  INSERT INTO families(email) VALUES ('test@example.invalid') RETURNING id INTO fam;
  INSERT INTO teachers(email,name) VALUES ('teacher@example.invalid','Teacher') RETURNING id INTO teacher;
  INSERT INTO learners(family_id,display_name,age_band) VALUES (fam,'Test','8-9') RETURNING id INTO kid;
  INSERT INTO cohorts(name,schedule,start_date,end_date,access_period,capacity,fee_cents,currency)
    VALUES ('A','Tue','2026-05-01','2026-05-28','4 weeks',1,9600,'USD') RETURNING id INTO c;
  INSERT INTO cohorts(name,schedule,start_date,end_date,access_period,capacity,fee_cents,currency)
    VALUES ('B','Tue','2026-05-01','2026-05-28','4 weeks',1,9600,'USD') RETURNING id INTO other_c;
  INSERT INTO cohort_teachers VALUES (teacher,c);
  INSERT INTO enrollments(learner_id,cohort_id,amount_cents,currency,status,submitted_at,payment_deadline)
    VALUES (kid,c,9600,'USD','pending',now(),current_date+3) RETURNING id INTO e;
  PERFORM pg_temp.expect_error(format($q$
    INSERT INTO enrollments(learner_id,cohort_id,amount_cents,currency,status,submitted_at,payment_deadline)
    VALUES (%L,%L,9600,'USD','pending',now(),current_date+3)$q$,kid,other_c),
    '23505','enrollment_live');
  UPDATE enrollments SET status='confirmed', confirmed_at=now() WHERE id=e;
  INSERT INTO classroom_codes(code_hash,enrollment_id) VALUES (code,e);
  PERFORM pg_temp.expect_error(format('INSERT INTO classroom_codes(code_hash,enrollment_id) VALUES (%L,%L)',
    decode(repeat('cd',32),'hex'),e),'23505','classroom_code_current');
  FOR i IN 1..2 LOOP
    UPDATE classroom_codes SET consumed_at=clock_timestamp()
      WHERE code_hash=code AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>clock_timestamp();
    GET DIAGNOSTICS changed = ROW_COUNT;
    IF changed <> 2-i THEN RAISE EXCEPTION 'Code consumption failed'; END IF;
  END LOOP;
  PERFORM pg_temp.expect_error(format('INSERT INTO sessions(token_hash,family_id,enrollment_id) VALUES (%L,%L,%L)',code,fam,e),'23514');

  INSERT INTO lessons(cohort_id,track,week,title,objective,starts_at,duration_min,meeting_url,published_at)
    VALUES (c,'arabic',1,'Words','Learn words',now(),45,'https://meet.google.com/example',now()) RETURNING id INTO l;
  INSERT INTO lessons(cohort_id,track,week,title,objective,starts_at,duration_min,meeting_url)
    VALUES (other_c,'arabic',1,'Words','Learn words',now(),45,'https://meet.google.com/example') RETURNING id INTO other_l;
  PERFORM pg_temp.expect_error(format('INSERT INTO lesson_progress(enrollment_id,cohort_id,lesson_id) VALUES (%L,%L,%L)',e,c,other_l),'23503');
  INSERT INTO lesson_progress(enrollment_id,cohort_id,lesson_id,attendance,minutes_late,taken_by,taken_at)
    VALUES(e,c,l,'late',8,teacher,now());
  PERFORM pg_temp.expect_error(format($q$UPDATE lesson_progress SET attendance='present'
    WHERE enrollment_id=%L AND lesson_id=%L$q$,e,l),'23514');

  INSERT INTO learners(family_id,display_name,age_band) VALUES(fam,'Sibling','10-12') RETURNING id INTO kid;
  INSERT INTO enrollments(learner_id,cohort_id,amount_cents,currency,status,submitted_at,payment_deadline)
    VALUES(kid,other_c,9600,'USD','pending',now(),current_date+3) RETURNING id INTO other_e;
  INSERT INTO cohort_teachers VALUES(teacher,other_c);
  -- Identity comes from the server session. No endpoint accepts a role or a family ID as proof.
  INSERT INTO sessions(token_hash,family_id) VALUES(parent_session,fam);
  INSERT INTO sessions(token_hash,teacher_id) VALUES(staff_session,teacher);
  INSERT INTO sessions(token_hash,enrollment_id) VALUES(child_session,e),(pending_session,other_e);
  INSERT INTO families(email) VALUES ('other@example.invalid') RETURNING id INTO unrelated;
  INSERT INTO sessions(token_hash,family_id) VALUES(unrelated_session,unrelated);
  INSERT INTO teachers(email,name) VALUES ('colleague@example.invalid','Colleague') RETURNING id INTO colleague;
  INSERT INTO cohort_teachers VALUES(colleague,other_c);
  INSERT INTO sessions(token_hash,teacher_id) VALUES(colleague_session,colleague);
  PERFORM pg_temp.expect_error(format($q$INSERT INTO assets(teacher_id,purpose,display_name,object_key,media_type,size_bytes)
    VALUES(%L,'library','huge.pdf','test/oversize','application/pdf',26214401)$q$,teacher),'23514');
  PERFORM pg_temp.expect_error(format($q$INSERT INTO assets(teacher_id,purpose,display_name,object_key,media_type,size_bytes,state)
    VALUES(%L,'library','unsafe.pdf','test/missing-scan','application/pdf',12,'ready')$q$,teacher),'23514');

  INSERT INTO transfer_instructions(cohort_id,sealed_details,key_id) VALUES(other_c,code,'test');
  PERFORM pg_temp.expect_error(format($q$INSERT INTO transfer_instructions(cohort_id,sealed_details,key_id)
    VALUES(%L,%L,'test')$q$,other_c,code),'23505','transfer_current');
  INSERT INTO conversations(enrollment_id,teacher_id,last_seq) VALUES(e,teacher,1) RETURNING id INTO thread;
  INSERT INTO conversations(enrollment_id,teacher_id,last_seq) VALUES(other_e,teacher,3) RETURNING id INTO other_thread;
  PERFORM pg_temp.expect_error(format($q$INSERT INTO assets(conversation_id,sender,purpose,display_name,object_key,media_type,size_bytes)
    VALUES(%L,'family','chat','oversize.png','test/oversize-proof','image/png',10485761)$q$,other_thread),'23514');
  PERFORM pg_temp.expect_error(format($q$INSERT INTO assets(conversation_id,sender,purpose,display_name,object_key,media_type,size_bytes)
    VALUES(%L,'family','chat','page.html','test/html','text/html',10)$q$,other_thread),'23514');
  PERFORM pg_temp.expect_error(format('INSERT INTO conversations(enrollment_id,teacher_id) VALUES(%L,%L)',e,teacher),'23505');
  PERFORM pg_temp.expect_error(format('UPDATE conversations SET teacher_read_seq=4 WHERE id=%L',other_thread),'23514');
  INSERT INTO assets(conversation_id,sender,purpose,display_name,object_key,media_type,size_bytes,sha256,state,object_version)
    VALUES(other_thread,'family','chat','sample.png','test/proof','image/png',100,code,'ready','1') RETURNING id INTO proof;
  INSERT INTO assets(conversation_id,sender,purpose,display_name,object_key,media_type,size_bytes,sha256,state,object_version)
    VALUES(other_thread,'family','chat','transfer.pdf','test/receipt','application/pdf',100,code,'ready','1') RETURNING id INTO receipt;
  IF EXISTS(SELECT FROM shared_file(parent_session,proof)) THEN RAISE EXCEPTION 'Unsent proof visible'; END IF;
  PERFORM pg_temp.expect_error(format($q$INSERT INTO chat_messages(conversation_id,enrollment_id,seq,sender)
    VALUES(%L,%L,1,'family')$q$,thread,e),'23514');
  PERFORM pg_temp.expect_error(format($q$INSERT INTO chat_messages(conversation_id,enrollment_id,seq,sender,kind)
    VALUES(%L,%L,1,'family','bank_details')$q$,thread,e),'23514');
  INSERT INTO chat_messages(conversation_id,enrollment_id,seq,sender,kind,file_count) VALUES
    (thread,e,1,'family','bank_request',0),
    (other_thread,other_e,1,'family','bank_request',0),
    (other_thread,other_e,2,'teacher','bank_details',0),
    (other_thread,other_e,3,'family','payment_proof',2);
  PERFORM pg_temp.expect_error(format($q$INSERT INTO message_files VALUES(%L,1,%L,'family',1,%L)$q$,thread,e,proof),'23503');
  PERFORM pg_temp.expect_error(format($q$INSERT INTO message_files VALUES(%L,2,%L,'teacher',1,%L)$q$,other_thread,other_e,proof),'23503');
  INSERT INTO message_files VALUES(other_thread,3,other_e,'family',1,proof),(other_thread,3,other_e,'family',2,receipt);
  IF NOT EXISTS(SELECT FROM shared_file(parent_session,proof))
     OR NOT EXISTS(SELECT FROM shared_file(staff_session,receipt))
     OR EXISTS(SELECT FROM shared_file(child_session,proof))
     OR EXISTS(SELECT FROM shared_file(unrelated_session,proof))
     OR EXISTS(SELECT FROM shared_file(colleague_session,proof))
     OR EXISTS(SELECT FROM chat_scope(child_session)) THEN RAISE EXCEPTION 'Incorrect chat scope'; END IF;
  DELETE FROM cohort_teachers WHERE teacher_id=teacher AND cohort_id=other_c;
  IF EXISTS(SELECT FROM shared_file(staff_session,proof)) THEN RAISE EXCEPTION 'Former teacher has access'; END IF;
  INSERT INTO cohort_teachers VALUES(teacher,other_c);
  UPDATE teachers SET disabled_at=now() WHERE id=teacher;
  IF EXISTS(SELECT FROM shared_file(staff_session,proof)) THEN RAISE EXCEPTION 'Disabled teacher'; END IF;
  UPDATE teachers SET disabled_at=NULL WHERE id=teacher;
  PERFORM pg_temp.expect_error(format($q$INSERT INTO enrollment_events(enrollment_id,event,teacher_id,evidence_id)
    VALUES(%L,'confirmed',%L,%L)$q$,e,teacher,proof),'23503');

  INSERT INTO assets(teacher_id,purpose,display_name,object_key,media_type,size_bytes,sha256,state,object_version)
    VALUES(teacher,'library','sample.pdf','test/shared','application/pdf',300,code,'ready','1') RETURNING id INTO shared;
  INSERT INTO library_items(teacher_id,title) VALUES(teacher,'Reading') RETURNING id INTO item;
  PERFORM pg_temp.expect_error(format('INSERT INTO library_files(item_id,teacher_id,position,asset_id)
    VALUES(%L,%L,1,%L)',item,teacher,proof),'23503');
  INSERT INTO library_files(item_id,teacher_id,position,asset_id) VALUES(item,teacher,1,shared);
  PERFORM pg_temp.expect_error(format('INSERT INTO material_targets VALUES(%L,%L,%L)',item,c,other_l),'23503');
  INSERT INTO material_targets VALUES(item,c,NULL),(item,c,l),(item,other_c,other_l);
  -- Flush deferred guards even though this test ends with a rollback.
  SET CONSTRAINTS ALL IMMEDIATE;
  PERFORM pg_temp.expect_error(format('DELETE FROM message_files WHERE asset_id=%L',receipt),
    '23514','message_file_count');
  PERFORM pg_temp.expect_error(format('DELETE FROM material_targets WHERE item_id=%L',item),
    '23514','library_item_incomplete');
  PERFORM pg_temp.expect_error(format('DELETE FROM library_files WHERE item_id=%L',item),
    '23514','library_item_incomplete');
  PERFORM pg_temp.expect_error(format('INSERT INTO material_targets VALUES(%L,%L,NULL)',item,c),'23505');
  IF (SELECT count(*) FROM student_materials WHERE item_id=item AND enrollment_id=e) <> 1
     OR NOT EXISTS(SELECT FROM shared_file(child_session,shared))
     OR NOT EXISTS(SELECT FROM shared_file(staff_session,shared))
     OR EXISTS(SELECT FROM shared_file(parent_session,shared))
     OR EXISTS(SELECT FROM shared_file(colleague_session,shared))
     OR EXISTS(SELECT FROM shared_file(pending_session,shared)) THEN RAISE EXCEPTION 'Incorrect audience'; END IF;
  UPDATE sessions SET revoked_at=now() WHERE token_hash=child_session;
  IF EXISTS(SELECT FROM shared_file(child_session,shared)) THEN RAISE EXCEPTION 'Revoked session'; END IF;
  UPDATE enrollments SET status='confirmed',confirmed_at=now() WHERE id=other_e;
  INSERT INTO enrollment_events(enrollment_id,event,teacher_id,evidence_id) VALUES(other_e,'confirmed',teacher,proof);
  IF EXISTS(SELECT FROM student_materials WHERE enrollment_id=other_e) THEN RAISE EXCEPTION 'Draft class visible'; END IF;
  UPDATE lessons SET published_at=now() WHERE id=other_l;
  IF (SELECT count(*) FROM student_materials WHERE item_id=item) <> 2
     OR NOT EXISTS(SELECT FROM shared_file(pending_session,shared))
     OR EXISTS(SELECT FROM shared_file(pending_session,proof)) THEN RAISE EXCEPTION 'Incorrect post-confirmation access'; END IF;
  DELETE FROM material_targets WHERE item_id=item AND lesson_id=other_l;
  IF EXISTS(SELECT FROM shared_file(pending_session,shared)) THEN RAISE EXCEPTION 'Target removal ignored'; END IF;
  INSERT INTO material_targets VALUES(item,other_c,other_l);
  UPDATE assets SET state='rejected' WHERE id=shared;
  IF EXISTS(SELECT FROM shared_file(pending_session,shared)) THEN RAISE EXCEPTION 'Rejected object visible'; END IF;
  UPDATE assets SET state='ready' WHERE id=shared;
  UPDATE lessons SET session_state='cancelled' WHERE id=other_l;
  IF EXISTS(SELECT FROM student_materials WHERE enrollment_id=other_e) THEN RAISE EXCEPTION 'Cancelled class visible'; END IF;
  UPDATE library_items SET withdrawn_at=now() WHERE id=item;
  SET CONSTRAINTS ALL DEFERRED;
  IF EXISTS(SELECT FROM student_materials WHERE item_id=item)
     OR EXISTS(SELECT FROM shared_file(staff_session,shared)) THEN RAISE EXCEPTION 'Withdrawn upload visible'; END IF;
  INSERT INTO stories(cohort_id,slug,title,status,release_date,paragraphs,question,reference)
    VALUES (c,'one','One','reviewed',current_date,ARRAY['Text'],'What did you learn?','Surah Luqman 31:12') RETURNING id INTO s;
  INSERT INTO stories(cohort_id,slug,title,status,release_date,paragraphs,question,reference)
    VALUES (c,'two','Two','draft',current_date,ARRAY['Text'],'What did you learn?','Surah Luqman 31:12');
  PERFORM pg_temp.expect_error(format('UPDATE stories SET status=''scheduled'' WHERE slug=''two'' AND cohort_id=%L',c),'23505','story_slot');
  UPDATE stories SET status='scheduled' WHERE id=s;
  INSERT INTO story_reads(enrollment_id,cohort_id,story_id) VALUES(e,c,s),(e,c,s) ON CONFLICT DO NOTHING;
  IF (SELECT count(*) FROM story_reads WHERE enrollment_id=e) <> 1 THEN RAISE EXCEPTION 'Read count'; END IF;

  INSERT INTO practices(lesson_id,cohort_id) VALUES(l,c) RETURNING id INTO p;
  INSERT INTO practice_revisions(practice_id,revision,title) VALUES(p,1,'Reading');
  INSERT INTO questions VALUES(p,1,'q1',0,'listen_match','book','Choose','كتاب','kitab','book',NULL,'[{"id":"x"}]',ARRAY['x'],'Read it');
  INSERT INTO practice_rounds(enrollment_id,cohort_id,practice_id,revision) VALUES(e,c,p,1) RETURNING id INTO r;
  PERFORM pg_temp.expect_error(format('INSERT INTO practice_rounds(enrollment_id,cohort_id,practice_id,revision) VALUES(%L,%L,%L,1)',e,c,p),'23505','round_current');
  INSERT INTO answers(round_id,practice_id,revision,question_key,selection,status,tries,hint_used)
    VALUES(r,p,1,'q1',ARRAY['x'],'correct',1,true);
  IF (SELECT independent FROM answers WHERE round_id=r) THEN RAISE EXCEPTION 'Hint counted as independent'; END IF;
  UPDATE practice_rounds SET completed_at=now() WHERE id=r;
  INSERT INTO marks(enrollment_id,cohort_id,track,kind,title,week,assessed_on,score,out_of,lesson_id,practice_id,round_id)
    VALUES(e,c,'arabic','quiz','Practice',1,current_date,1,2,l,p,r);

  INSERT INTO assignments(lesson_id,cohort_id,title,instructions,response_type,max_chars)
    VALUES(l,c,'Homework','Write','text',500) RETURNING id INTO a;
  INSERT INTO assignment_work(enrollment_id,cohort_id,assignment_id) VALUES(e,c,a);
  INSERT INTO attempts(enrollment_id,cohort_id,assignment_id,number,response_text)
    VALUES(e,c,a,1,'Text') RETURNING id INTO work;
  PERFORM pg_temp.expect_error(format($q$INSERT INTO attempts(enrollment_id,cohort_id,assignment_id,number,response_text)
    VALUES(%L,%L,%L,2,'More')$q$,e,c,a),'23505','attempt_pending');
  PERFORM pg_temp.expect_error(format('UPDATE attempts SET reviewed_at=now() WHERE id=%L',work),'23514');
  UPDATE attempts SET reviewed_at=now(),reviewer_id=teacher,next_step='Try a longer sentence.',revision_allowed=true,score=8.5 WHERE id=work;
  INSERT INTO marks(enrollment_id,cohort_id,track,kind,title,week,assessed_on,score,out_of,lesson_id,assignment_id,attempt_number,teacher_id)
    VALUES(e,c,'arabic','homework','Homework',1,current_date,8.5,10,l,a,1,teacher);
  INSERT INTO attempts(enrollment_id,cohort_id,assignment_id,number,response_text) VALUES(e,c,a,2,'More');
  PERFORM pg_temp.expect_error(format('UPDATE marks SET score=11 WHERE enrollment_id=%L',e),'23514');
  INSERT INTO marks(enrollment_id,cohort_id,track,kind,title,week,assessed_on,score,out_of,lesson_id,teacher_id)
    VALUES(e,c,'arabic','participation','Class',1,current_date,1,1,l,teacher);
  PERFORM pg_temp.expect_error(format($q$INSERT INTO marks(enrollment_id,cohort_id,track,kind,title,week,assessed_on,score,out_of,lesson_id,teacher_id)
    VALUES(%L,%L,'arabic','participation','Class',1,current_date,1,1,%L,%L)$q$,e,c,l,teacher),'23505','mark_participation');
END $$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
