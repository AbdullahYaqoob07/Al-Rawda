import { PILOT } from "@/content/pilot";
import { STORY_CONTENT } from "@/content/stories";
import { addDays, cohortToday, dayOfWeek } from "./dates";
import type { AppState, Lesson, Practice, Story } from "./types";

export const STATE_VERSION = 3;
export const DEMO = {
  teacherEmail: "teacher@alrawda.example",
  teacherName: "Ustadha Huda",
  familyEmail: "parent@example.com",
  invitedTeachers: ["teacher@alrawda.example"],
};

const iso = (ymd: string, hhmm = "12:00") => new Date(`${ymd}T${hhmm}:00-05:00`).toISOString();

/** Pilot week 1 starts on the Monday on or before (today − 7) so "today" is always in week 2. */
export function pilotStart(today: string) {
  const ref = addDays(today, -7);
  const dow = dayOfWeek(ref); // 0 Sun..6 Sat
  const back = (dow + 6) % 7;
  return addDays(ref, -back);
}

export function seedState(today = cohortToday()): AppState {
  const S = pilotStart(today);
  const T = today;
  const now = new Date().toISOString();
  const tue = (w: number) => addDays(S, 1 + (w - 1) * 7);
  const thu = (w: number) => addDays(S, 3 + (w - 1) * 7);

  const lesson = (l: Partial<Lesson> & Pick<Lesson, "id" | "track" | "week" | "title" | "objective" | "date">): Lesson => ({
    cohortId: "cohort-a",
    time: "16:30",
    durationMin: 45,
    meetingUrl: "https://meet.example.org/al-rawda-a",
    status: "published",
    session: l.date < T ? "completed" : "scheduled",
    recap: "",
    materials: [],
    activity: "",
    replay: "none",
    updatedAt: now,
    publishedAt: now,
    ...l,
  });

  const lessons: Lesson[] = [
    lesson({
      id: "ar-1",
      track: "arabic",
      week: 1,
      title: "Hello! Sun, moon and cat",
      objective: "Greet the class in Arabic and recognise three picture words: sun, moon and cat.",
      date: tue(1),
      recap:
        "We said اَلسَّلَامُ عَلَيْكُمْ to each other and met three words: شَمْسٌ (sun), قَمَرٌ (moon) and قِطَّةٌ (cat). Everyone found the moon on their picture card.",
      materials: [
        { id: "m1", label: "Word list: sun, moon, cat", kind: "text", body: ["شَمْسٌ — shamsun — sun", "قَمَرٌ — qamarun — moon", "قِطَّةٌ — qiṭṭatun — cat"] },
      ],
      activity: "Point to something in your home that is round like the sun or the moon, and say its Arabic word.",
      practiceId: "pr-ar-1",
    }),
    lesson({
      id: "ar-2",
      track: "arabic",
      week: 2,
      title: "This is a book: هٰذَا",
      objective: "Use هٰذَا (this is) with four classroom and home words to make a short sentence.",
      date: tue(2),
      recap:
        "We learned هٰذَا (this is) and built sentences like هٰذَا كِتَابٌ (This is a book). We practised كِتَابٌ, قَلَمٌ, بَابٌ and بَيْتٌ, then described a big book with كَبِيرٌ.",
      materials: [
        {
          id: "m1",
          label: "Word list: this is, book, pencil, door, house",
          kind: "text",
          body: ["هٰذَا — hādhā — this is", "كِتَابٌ — kitābun — book", "قَلَمٌ — qalamun — pencil", "بَابٌ — bābun — door", "بَيْتٌ — baytun — house", "كَبِيرٌ — kabīrun — big"],
        },
        { id: "m2", label: "Printable word cards", kind: "file", fileType: "PDF", sizeKb: 240 },
      ],
      activity: "Practise the five words in the practice player, then write your sentences in the assignment.",
      replay: "unavailable",
      practiceId: "pr-ar-2",
      assignmentId: "as-ar-2",
    }),
    lesson({
      id: "ar-3",
      track: "arabic",
      week: 3,
      title: "My house: rooms and doors",
      objective: "Name rooms at home and describe them with big and small.",
      date: tue(3),
      activity: "Draw your home and label two rooms.",
    }),
    lesson({
      id: "ar-4",
      track: "arabic",
      week: 4,
      title: "Show and tell",
      objective: "Present one object from home using a full Arabic sentence.",
      date: tue(4),
      status: "draft",
      publishedAt: undefined,
    }),
    lesson({
      id: "qu-1",
      track: "quran",
      week: 1,
      title: "First reading check",
      objective: "Meet your teacher and read a few letters so she knows where to start.",
      date: thu(1),
      recap: "Each learner read a short line with the teacher. Your teacher has written your next step on your Qur’an page.",
      activity: "No practice this week. Listen to the daily story instead.",
    }),
    lesson({
      id: "qu-2",
      track: "quran",
      week: 2,
      title: "Short vowels: fatḥa, kasra and ḍamma",
      objective: "Read letters with the three short vowels clearly and evenly.",
      date: thu(2),
      materials: [
        { id: "m1", label: "Vowel chart", kind: "text", body: ["بَ — ba (fatḥa)", "بِ — bi (kasra)", "بُ — bu (ḍamma)", "تَ تِ تُ — ta ti tu", "ثَ ثِ ثُ — tha thi thu"] },
      ],
      activity: "Read the vowel chart aloud twice a day. In class your teacher will listen to one line.",
      assignmentId: "as-qu-2",
    }),
    lesson({
      id: "qu-3",
      track: "quran",
      week: 3,
      title: "Reading Al-Fātiḥa, verses 1–2",
      objective: "Read the first two verses of Al-Fātiḥa with the teacher, joining letters smoothly.",
      date: thu(3),
    }),
    lesson({
      id: "qu-4",
      track: "quran",
      week: 4,
      title: "Reading review and next steps",
      objective: "Read with the teacher and agree a practice plan for after the pilot.",
      date: thu(4),
      status: "draft",
      publishedAt: undefined,
    }),
    lesson({
      id: "b-ar-1",
      cohortId: "cohort-b",
      track: "arabic",
      week: 1,
      title: "Hello! Sun, moon and cat",
      objective: "Greet the class and recognise three picture words.",
      date: addDays(S, 5),
      time: "10:00",
    }),
  ];

  const practices: Practice[] = [
    {
      id: "pr-ar-1",
      lessonId: "ar-1",
      title: "Sun, moon and cat",
      questions: [
        {
          id: "q1", type: "listen_match", vocabId: "shams", prompt: "Listen and choose the picture", arabic: "شَمْسٌ", translit: "shamsun", meaning: "sun",
          options: [
            { id: "sun", label: "Sun", picture: "sun" },
            { id: "moon", label: "Moon", picture: "moon" },
            { id: "cat", label: "Cat", picture: "cat" },
          ],
          correct: ["sun"], hint: "It shines in the day.",
        },
        {
          id: "q2", type: "listen_match", vocabId: "qamar", prompt: "Listen and choose the picture", arabic: "قَمَرٌ", translit: "qamarun", meaning: "moon",
          options: [
            { id: "tree", label: "Tree", picture: "tree" },
            { id: "moon", label: "Moon", picture: "moon" },
            { id: "sun", label: "Sun", picture: "sun" },
          ],
          correct: ["moon"], hint: "You see it at night.",
        },
        {
          id: "q3", type: "picture_word", vocabId: "qitta", prompt: "Which word matches the picture?", arabic: "قِطَّةٌ", translit: "qiṭṭatun", meaning: "cat", picture: "cat",
          options: [
            { id: "qitta", label: "qiṭṭatun", arabic: "قِطَّةٌ", translit: "qiṭṭatun" },
            { id: "shams", label: "shamsun", arabic: "شَمْسٌ", translit: "shamsun" },
            { id: "qamar", label: "qamarun", arabic: "قَمَرٌ", translit: "qamarun" },
          ],
          correct: ["qitta"], hint: "It starts with the letter ق (qāf) and has a shadda on ط.",
        },
      ],
    },
    {
      id: "pr-ar-2",
      lessonId: "ar-2",
      title: "This is a book",
      questions: [
        {
          id: "q1", type: "listen_match", vocabId: "kitab", prompt: "Listen and choose the picture", arabic: "كِتَابٌ", translit: "kitābun", meaning: "book",
          options: [
            { id: "book", label: "Book", picture: "book" },
            { id: "sun", label: "Sun", picture: "sun" },
            { id: "door", label: "Door", picture: "door" },
            { id: "cat", label: "Cat", picture: "cat" },
          ],
          correct: ["book"], hint: "It has pages you read.",
        },
        {
          id: "q2", type: "picture_word", vocabId: "qalam", prompt: "Which word matches the picture?", arabic: "قَلَمٌ", translit: "qalamun", meaning: "pencil", picture: "pencil",
          options: [
            { id: "bab", label: "bābun", arabic: "بَابٌ", translit: "bābun" },
            { id: "qalam", label: "qalamun", arabic: "قَلَمٌ", translit: "qalamun" },
            { id: "shams", label: "shamsun", arabic: "شَمْسٌ", translit: "shamsun" },
          ],
          correct: ["qalam"], hint: "It starts with the letter ق (qāf).",
        },
        {
          id: "q3", type: "listen_match", vocabId: "bab", prompt: "Listen and choose the picture", arabic: "بَابٌ", translit: "bābun", meaning: "door",
          options: [
            { id: "house", label: "House", picture: "house" },
            { id: "door", label: "Door", picture: "door" },
            { id: "moon", label: "Moon", picture: "moon" },
          ],
          correct: ["door"], hint: "You open it to come inside.",
        },
        {
          id: "q4", type: "picture_word", vocabId: "bayt", prompt: "Which word matches the picture?", arabic: "بَيْتٌ", translit: "baytun", meaning: "house", picture: "house",
          options: [
            { id: "kitab", label: "kitābun", arabic: "كِتَابٌ", translit: "kitābun" },
            { id: "qamar", label: "qamarun", arabic: "قَمَرٌ", translit: "qamarun" },
            { id: "bayt", label: "baytun", arabic: "بَيْتٌ", translit: "baytun" },
          ],
          correct: ["bayt"], hint: "It starts with ب (bā’) and ends with ت (tā’).",
        },
        {
          id: "q5", type: "phrase_builder", vocabId: "hadha", prompt: "Build the sentence: “This is a big book.”", arabic: "هٰذَا كِتَابٌ كَبِيرٌ", translit: "hādhā kitābun kabīrun", meaning: "This is a big book.",
          options: [
            { id: "kabir", label: "kabīrun (big)", arabic: "كَبِيرٌ", translit: "kabīrun" },
            { id: "hadha", label: "hādhā (this is)", arabic: "هٰذَا", translit: "hādhā" },
            { id: "bayt", label: "baytun (house)", arabic: "بَيْتٌ", translit: "baytun" },
            { id: "kitab", label: "kitābun (book)", arabic: "كِتَابٌ", translit: "kitābun" },
          ],
          correct: ["hadha", "kitab", "kabir"], hint: "Start with هٰذَا (this is). The describing word comes after the thing.",
        },
      ],
    },
  ];

  // Stories: T−7..T+2 with a missing slot at T−3 and a gap at T+3; one unscheduled draft.
  const slots: [string, number | null, Story["status"]][] = [
    ["nuh", -7, "scheduled"],
    ["musa1", -6, "scheduled"],
    ["musa2", -5, "scheduled"],
    ["musa3", -4, "scheduled"],
    ["yunus", -2, "scheduled"],
    ["ibrahim", -1, "scheduled"],
    ["luqman", 0, "scheduled"],
    ["sulayman", 1, "scheduled"],
    ["maryam", 2, "reviewed"],
    ["cave", null, "draft"],
  ];
  const stories: Story[] = slots.map(([key, off, status]) => ({
    ...STORY_CONTENT[key],
    id: `st-${key}`,
    cohortId: "cohort-a",
    date: off === null ? undefined : addDays(T, off),
    status,
    updatedAt: now,
  }));

  return {
    version: STATE_VERSION,
    seededOn: T,
    families: [
      { id: "fam-demo", adultName: "Sample Parent", email: DEMO.familyEmail, createdAt: iso(addDays(S, -10)) },
      { id: "fam-b", adultName: "Family B (sample)", email: "family-b@example.com", createdAt: iso(addDays(S, -9)) },
      { id: "fam-c", adultName: "Family C (sample)", email: "family-c@example.com", createdAt: iso(addDays(S, -6)) },
      { id: "fam-d", adultName: "Family D (sample)", email: "family-d@example.com", createdAt: iso(addDays(T, -2)) },
    ],
    learners: [
      { id: "lr-amina", familyId: "fam-demo", displayName: "Amina", ageBand: "10-12" },
      { id: "lr-idris", familyId: "fam-demo", displayName: "Idris", ageBand: "8-9" },
      { id: "lr-zayd", familyId: "fam-b", displayName: "Zayd", ageBand: "10-12" },
      { id: "lr-hana", familyId: "fam-c", displayName: "Hana", ageBand: "8-9" },
      { id: "lr-bilal", familyId: "fam-d", displayName: "Bilal", ageBand: "8-9" },
    ],
    cohorts: [
      {
        id: "cohort-a",
        name: "Pilot group A · Weekday afternoons",
        schedule: PILOT.classPattern,
        startDate: S,
        endDate: addDays(S, 27),
        capacity: 8,
        seatsTaken: 5,
        status: "open",
        feeCents: PILOT.feeCents,
        currency: PILOT.currency,
        accessPeriod: `Classroom access until ${addDays(S, 41)} (two weeks after the last class)`,
      },
      {
        id: "cohort-b",
        name: "Pilot group B · Saturday mornings",
        schedule: "Saturdays, 10:00–11:30 AM ET (both tracks)",
        startDate: addDays(S, 5),
        endDate: addDays(S, 26),
        capacity: 8,
        seatsTaken: 8,
        status: "full",
        feeCents: PILOT.feeCents,
        currency: PILOT.currency,
        accessPeriod: "Classroom access until two weeks after the last class",
      },
    ],
    enrollments: [
      {
        id: "enr-amina", reference: "AR-1041", familyId: "fam-demo", learnerId: "lr-amina", cohortId: "cohort-a", status: "confirmed", draftStep: 3,
        amountCents: PILOT.feeCents, currency: PILOT.currency, accessNote: "", createdAt: iso(addDays(S, -10)), submittedAt: iso(addDays(S, -10)),
        confirmedAt: iso(addDays(S, -8), "10:15"), paymentDeadline: addDays(S, -7),
        history: [
          { at: iso(addDays(S, -10)), label: "Enrollment submitted" },
          { at: iso(addDays(S, -8), "10:15"), label: "Payment confirmed by the instructor" },
        ],
      },
      {
        id: "enr-idris", reference: "AR-1057", familyId: "fam-demo", learnerId: "lr-idris", cohortId: "cohort-a", status: "pending", draftStep: 3,
        amountCents: PILOT.feeCents, currency: PILOT.currency, accessNote: "", createdAt: iso(addDays(T, -1)), submittedAt: iso(addDays(T, -1)),
        paymentDeadline: addDays(T, 2),
        history: [{ at: iso(addDays(T, -1)), label: "Enrollment submitted" }],
      },
      {
        id: "enr-zayd", reference: "AR-1043", familyId: "fam-b", learnerId: "lr-zayd", cohortId: "cohort-a", status: "confirmed", draftStep: 3,
        amountCents: PILOT.feeCents, currency: PILOT.currency, accessNote: "", createdAt: iso(addDays(S, -9)), submittedAt: iso(addDays(S, -9)),
        confirmedAt: iso(addDays(S, -7)), history: [{ at: iso(addDays(S, -9)), label: "Enrollment submitted" }, { at: iso(addDays(S, -7)), label: "Payment confirmed by the instructor" }],
      },
      {
        id: "enr-hana", reference: "AR-1049", familyId: "fam-c", learnerId: "lr-hana", cohortId: "cohort-a", status: "needs_action", draftStep: 3,
        amountCents: PILOT.feeCents, currency: PILOT.currency, accessNote: "", createdAt: iso(addDays(S, -6)), submittedAt: iso(addDays(S, -6)),
        issue: "The transfer we received did not include the payment reference. Reply with the transfer date so we can match it.",
        history: [{ at: iso(addDays(S, -6)), label: "Enrollment submitted" }, { at: iso(addDays(S, -3)), label: "Instructor requested a correction" }],
      },
      {
        id: "enr-bilal", reference: "AR-1060", familyId: "fam-d", learnerId: "lr-bilal", cohortId: "cohort-a", status: "pending", draftStep: 3,
        amountCents: PILOT.feeCents, currency: PILOT.currency, accessNote: "Prefers a seat near the front of the video grid.", createdAt: iso(addDays(T, -2)), submittedAt: iso(addDays(T, -2)),
        paymentDeadline: addDays(T, 1), history: [{ at: iso(addDays(T, -2)), label: "Enrollment submitted" }],
      },
    ],
    codes: [],
    lessons,
    practices,
    assignments: [
      {
        id: "as-ar-2",
        lessonId: "ar-2",
        track: "arabic",
        title: "Three sentences with هٰذَا",
        instructions:
          "Write three short sentences that start with هٰذَا (this is). Use words from this week. You can write in Arabic letters, or in English letters if you are still learning to write Arabic.",
        example: "هٰذَا بَابٌ — This is a door.",
        responseType: "text",
        dueDate: addDays(T, 4),
        lateAllowed: true,
        maxChars: 600,
      },
      {
        id: "as-qu-2",
        lessonId: "qu-2",
        track: "quran",
        title: "Read the vowel chart",
        instructions:
          "Read the vowel chart from top to bottom, slowly and clearly. Your teacher will listen in class. If you like, you can also record yourself reading one line and send it before class.",
        responseType: "recording",
        availableFrom: thu(1),
        dueDate: addDays(T, 1),
        lateAllowed: false,
        maxChars: 300,
      },
    ],
    attempts: [
      {
        id: "att-zayd-1",
        assignmentId: "as-ar-2",
        learnerId: "lr-zayd",
        number: 1,
        text: "هٰذَا كِتَابٌ\nهٰذَا قَلَمٌ\nhādhā baytun kabīrun",
        submittedAt: iso(addDays(T, -1), "18:20"),
        status: "submitted",
        feedbackSeen: false,
      },
    ],
    drafts: {},
    stories,
    progress: {
      "lr-amina": {
        vocab: {
          shams: { practised: true, independent: true, hintAssisted: false, updatedAt: iso(tue(1), "17:30") },
          qamar: { practised: true, independent: false, hintAssisted: true, updatedAt: iso(tue(1), "17:31") },
          qitta: { practised: true, independent: true, hintAssisted: false, updatedAt: iso(tue(1), "17:32") },
          kitab: { practised: true, independent: true, hintAssisted: false, updatedAt: iso(addDays(T, -1), "17:05") },
        },
        lessonsComplete: ["ar-1", "qu-1"],
        storiesRead: {
          "st-nuh": iso(addDays(T, -7), "17:00"),
          "st-musa1": iso(addDays(T, -6), "17:00"),
          "st-musa2": iso(addDays(T, -5), "17:00"),
        },
        practice: {
          "pr-ar-1": {
            currentIndex: 2,
            completed: true,
            startedAt: iso(tue(1), "17:28"),
            updatedAt: iso(tue(1), "17:32"),
            answers: {
              q1: { selected: "sun", status: "correct", tries: 1, hintShown: false, hintUsed: false, replays: 1, independent: true },
              q2: { selected: "moon", status: "correct", tries: 2, hintShown: false, hintUsed: true, replays: 0, independent: false },
              q3: { selected: "qitta", status: "correct", tries: 1, hintShown: false, hintUsed: false, replays: 0, independent: true },
            },
          },
          "pr-ar-2": {
            currentIndex: 1,
            completed: false,
            startedAt: iso(addDays(T, -1), "17:04"),
            updatedAt: iso(addDays(T, -1), "17:05"),
            answers: {
              q1: { selected: "book", status: "correct", tries: 1, hintShown: false, hintUsed: false, replays: 1, independent: true },
            },
          },
        },
        lastActivity: { title: "This is a book — practice", href: "/learn/practice/pr-ar-2", at: iso(addDays(T, -1), "17:05") },
      },
      "lr-zayd": { vocab: {}, lessonsComplete: ["ar-1"], storiesRead: {}, practice: {} },
    },
    readingChecks: [
      {
        learnerId: "lr-amina",
        date: thu(1),
        level: "Reads isolated letters confidently; starting short vowels.",
        nextStep: "Practise the short vowels on بَ بِ بُ, keeping each sound the same length.",
      },
      { learnerId: "lr-zayd", date: thu(1), level: "Knows most letters; mixes ث and س.", nextStep: "Show your tongue for ث, then say ثَ three times." },
    ],
    magicLinks: [],
    codeAttempts: [],
    demo: { failNext: false },
  };
}
