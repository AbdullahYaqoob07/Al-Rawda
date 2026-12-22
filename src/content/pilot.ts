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
    a: "Four weeks of Arabic and Qur’an for one child: live classes, practice, homework, daily stories and weekly reports.",
  },
  {
    q: "Which ages is the course for?",
    a: "Children aged 8 to 12, in groups of up to eight.",
  },
  {
    q: "How do live classes work?",
    a: "Your child signs in and presses Join class. It opens Google Meet and unlocks 10 minutes before the start.",
  },
  {
    q: "How is my child assessed?",
    a: "Homework, quizzes, recitation and participation make a grade from A to E for each subject, with a weekly report.",
  },
  {
    q: "How is payment handled?",
    a: "By bank transfer, using the reference you get after enrolling. The teacher confirms it, usually within three days.",
  },
  {
    q: "How does my child sign in?",
    a: "Create a classroom code in your family area. Your child enters it on the Student sign-in page.",
  },
  {
    q: "Who can see my child’s grades and work?",
    a: "Only you, your child and the teacher.",
  },
  {
    q: "Is a microphone required?",
    a: "No. Everything is written on screen, and recording at home is optional.",
  },
];
