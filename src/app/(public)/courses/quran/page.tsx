import type { Metadata } from "next";
import { CourseDetail } from "@/components/public/course-detail";
import { ListenButton } from "@/components/public/listen-button";

export const metadata: Metadata = { title: "Qur’an course" };

const sample = [
  "Prophet Sulayman (peace be upon him) had a great army of people, jinn and birds. One day they marched through a valley where many ants lived.",
  "A small ant called out to the others: “Ants, hurry into your homes, so Sulayman and his army do not step on you without knowing.”",
  "Allah had taught Sulayman to understand the speech of creatures. He heard the tiny ant and smiled.",
  "Instead of feeling proud, Sulayman prayed: “My Lord, help me to be thankful for the blessings You gave me and my parents, and to do good that pleases You.”",
];

export default function QuranCoursePage() {
  return (
    <CourseDetail
      track="quran"
      title="Qur’an"
      lede="Guided reading with a patient teacher, plus a short Qur’an story to return to every day."
      overview={[
        "The Qur’an track has two parts that stay separate. Reading practice is teacher-led: in the first class your teacher listens to your child read and decides where to start. After that, each week brings one reading task, such as short vowels or a verse, and the teacher writes one clear next step after listening.",
        "Recitation is reviewed live in class. Recording at home is optional. When it is offered, your child presses Record, listens back and chooses whether to send it. Only the teacher hears it.",
        "Every pilot day also has a three-to-five-minute story from the Qur’an, retold for children with its surah and verse reference and one question to talk about together. Stories are read for enjoyment and are never graded.",
      ]}
      example={
        <section id="story-sample" aria-labelledby="story-h" className="flex scroll-mt-6 flex-col gap-4">
          <h2 id="story-h" className="font-display text-[28px] font-semibold">
            Sample story: Sulayman and the ant
          </h2>
          <article className="flex max-w-[680px] flex-col gap-4 rounded-[18px] border border-border bg-card p-6 sm:p-8">
            <p className="text-sm text-muted-foreground">About 2 minutes · Surah An-Naml 27:18–19</p>
            <ListenButton text={sample.join(" ")} />
            {sample.map((p) => (
              <p key={p} className="text-[17px] leading-7">
                {p}
              </p>
            ))}
            <div className="rounded-[14px] bg-accent p-4">
              <h3 className="font-sans text-[15px] font-semibold text-primary">Think about it</h3>
              <p className="mt-1">The ant looked after the others. Who looks after you, and how can you thank them?</p>
            </div>
          </article>
        </section>
      }
      faq={[
        { q: "What if my child has never read the Qur’an?", a: "That’s fine. The first reading check finds the right starting point, from letters to short verses." },
        { q: "Are recordings required?", a: "No. The teacher always reviews reading live in class. Recording is optional for some tasks." },
        { q: "Who writes the stories?", a: "The instructor prepares and approves every retelling, with the surah and verse reference shown on each story." },
      ]}
    />
  );
}
