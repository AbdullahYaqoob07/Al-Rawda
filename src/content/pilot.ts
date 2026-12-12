/**
 * Public, operational example values for the pilot. The spec leaves these to the
 * operator; they are kept in one place so public pages and fixtures agree.
 */
export const PILOT = {
  ages: "8–12",
  weeks: 4,
  feeCents: 9600,
  currency: "USD",
  feeLabel: "$96",
  timezone: "America/New_York",
  timezoneLabel: "Eastern Time (ET)",
  classPattern: "Tuesdays (Arabic) and Thursdays (Qur’an), 4:30–5:15 PM ET",
  paymentMethod: "Bank transfer, confirmed manually by the instructor",
  paymentWindow: "within 3 days of submitting",
  /** Transfer details shown on the enrollment and shared by the teacher in Messages. */
  bank: {
    accountName: "Al Rawda Learning",
    accountNumber: "00-0000-0000",
    routingNumber: "000000000",
  },
  groupSize: "up to 8 learners per group",
  practice: "10–15 minutes of practice on non-class days",
  enrollmentState: "open" as "open" | "closed" | "full",
} as const;

export const FAQ = [
  {
    q: "What does one enrollment include?",
    a: "Both subjects for one child for four weeks: two live classes a week, practice exercises, marked homework, the daily Qur’an story and a weekly report. Arabic and Qur’an open in the classroom together as soon as payment is confirmed.",
  },
  {
    q: "Which ages is the course for?",
    a: "Children aged 8 to 12, taught in groups of up to eight. We ask for an age band rather than a date of birth.",
  },
  {
    q: "How do live classes work?",
    a: "Classes are held on Google Meet. Your child signs in to the Al Rawda classroom and presses Join class, which unlocks 10 minutes before the start. There are no meeting links for you to manage or forward.",
  },
  {
    q: "How is my child assessed?",
    a: "Homework, practice quizzes, recitation and class participation are all marked. Together they make a grade for Arabic and for Qur’an on a scale from A (Excellent) to E (Needs support). The teacher publishes a report with comments at the end of every week.",
  },
  {
    q: "How is payment handled?",
    a: "After you submit the enrollment form you will see the amount, bank transfer details and a payment reference. The teacher confirms payment, usually within three days, and the classroom opens. Until then the enrollment shows as pending in your family area.",
  },
  {
    q: "How does my child sign in?",
    a: "From your family area you create a six-character classroom code. Your child enters it on the Student sign-in page. Each code works once and expires after 30 minutes. On a shared device you can open the classroom directly instead.",
  },
  {
    q: "Who can see my child’s grades and work?",
    a: "Only you, your child and the teacher. Grades are never shared with other families, and students are not ranked against each other.",
  },
  {
    q: "Is a microphone required?",
    a: "No. Every word, story and task is written on screen, and audio only plays when your child presses Play. Recitation is assessed live in class, and recording at home is optional.",
  },
];
