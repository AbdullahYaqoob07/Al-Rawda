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
  groupSize: "up to 8 learners per group",
  practice: "10–15 minutes of practice on non-class days",
  enrollmentState: "open" as "open" | "closed" | "full",
} as const;

export const FAQ = [
  {
    q: "Does one enrollment really cover both tracks?",
    a: "Yes. One pilot fee covers Arabic and Qur’an for one learner for four weeks. When the instructor confirms payment, both tracks unlock in the classroom together.",
  },
  {
    q: "What age is the pilot for?",
    a: "Children aged 8 to 12. We ask for an age band, never a birth date. Younger or older siblings can join a later cohort.",
  },
  {
    q: "How is payment handled?",
    a: "After you submit the enrollment form you will see bank transfer instructions, the amount and a payment reference. The instructor confirms payment by hand, usually within three days. Until then the enrollment shows as pending in your family area.",
  },
  {
    q: "How does my child sign in?",
    a: "From your family area you create a short classroom code for one learner. Your child types it on the Student sign-in screen. Codes expire after 30 minutes and work once, and a new code cancels the old one. On a shared device you can also open the classroom directly.",
  },
  {
    q: "Do lessons need audio or a microphone?",
    a: "No. Every word, story and task has a written version. Audio plays only when your child presses Play. Recording a reading is optional, and the teacher can review reading live in class instead.",
  },
  {
    q: "Who sees my child’s work?",
    a: "Only your child’s teacher and you. Progress and feedback are private, and we never compare learners or show rankings.",
  },
];
