import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { CourseDetail } from "@/components/public/course-detail";
import { ListenButton } from "@/components/public/listen-button";
import { SplitWords } from "@/components/public/split-words";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Qur’an course") };
}

const sample = [
  "Prophet Sulayman (peace be upon him) had a great army of people, jinn and birds. One day they marched through a valley where many ants lived.",
  "A small ant called out to the others: “Ants, hurry into your homes, so Sulayman and his army do not step on you without knowing.”",
  "Allah had taught Sulayman to understand the speech of creatures. He heard the tiny ant and smiled.",
  "Instead of feeling proud, Sulayman prayed: “My Lord, help me to be thankful for the blessings You gave me and my parents, and to do good that pleases You.”",
];

export default async function QuranCoursePage() {
  const translate = await getTranslations();
  return (
    <CourseDetail
      track="quran"
      title={translate("Qur’an")}
      lede={translate("Reading assessed every week, and a short daily story.")}
      overview={[
        translate("The teacher listens to each student read in the first class and decides where they start."),
        translate("Each week has one reading focus. Recitation is marked in class, and students can also send a recording."),
        translate("A short Qur’an story every day, with its reference and one question to discuss at home."),
      ]}
      example={
        <section id="story-sample" aria-labelledby="story-h" className="flex scroll-mt-6 flex-col gap-4">
          <h2 id="story-h" data-reveal="words" className="font-display text-[28px] font-semibold">
            <SplitWords text={translate("Sample story: Sulayman and the ant")} />
          </h2>
          <article data-reveal="up" className="flex max-w-[680px] flex-col gap-4 card-surface p-4 sm:p-5">
            <p className="text-sm text-muted-foreground">{translate("About 2 minutes · Surah An-Naml 27:18–19")}</p>
            <ListenButton text={sample.map((paragraph) => translate(paragraph)).join(" ")} />
            {sample.map((p) => (
              <p key={p} className="text-[17px] leading-7">
                {translate(p)}
              </p>
            ))}
            <div className="rounded-[14px] bg-accent p-4">
              <h3 className="font-sans text-[15px] font-semibold text-primary">{translate("Think about it")}</h3>
              <p className="mt-1">{translate("The ant looked after the others. Who looks after you, and how can you thank them?")}</p>
            </div>
          </article>
        </section>
      }
      assessment={[
        { label: translate("Recitation"), weight: 60, detail: translate("Assessed live in class each week and marked out of 10.") },
        { label: translate("Reading tasks"), weight: 20, detail: translate("Weekly reading practice set by the teacher.") },
        { label: translate("Class participation"), weight: 20, detail: translate("Marked by the teacher after each live class.") },
      ]}
      faq={[
        { q: translate("What if my child has never read the Qur’an?"), a: translate("Many students begin with letters and short vowels.") },
        { q: translate("Are recordings required?"), a: translate("No. Recitation is assessed live in class.") },
        { q: translate("Who writes the stories?"), a: translate("The teacher approves each retelling.") },
      ]}
    />
  );
}
