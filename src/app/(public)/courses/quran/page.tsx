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
      lede="Reading with correct vowels and joining, assessed by the teacher every week, and a short Qur’an story for each day."
      overview={[
        "The first class is a placement reading. The teacher listens to each student read and decides where they start, from single letters to short verses.",
        "Each week has a reading focus, such as short vowels or the opening verses of Al-Fātiḥa. Recitation is assessed live in class and marked out of 10. Students can also record a line at home and send it to the teacher; only the teacher hears it.",
        "Every day of the course has a three-to-five-minute story from the Qur’an, retold for children with its surah and verse reference and one question to discuss at home. Stories are for reading and discussion and are not graded.",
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
      assessment={[
        { label: "Recitation", weight: 60, detail: "Assessed live in class each week and marked out of 10." },
        { label: "Reading tasks", weight: 20, detail: "Weekly reading practice set by the teacher." },
        { label: "Class participation", weight: 20, detail: "Marked by the teacher after each live class." },
      ]}
      faq={[
        { q: "What if my child has never read the Qur’an?", a: "The placement reading finds the right starting point. Many students begin with letters and short vowels." },
        { q: "Are recordings required?", a: "No. Recitation is always assessed live in class. Recording at home is optional." },
        { q: "Who writes the stories?", a: "The teacher prepares and approves each retelling. The surah and verse reference is shown with every story." },
      ]}
    />
  );
}
