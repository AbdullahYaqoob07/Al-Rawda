import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { CourseDetail } from "@/components/public/course-detail";
import { SampleWord } from "@/components/public/sample-word";
import { SplitWords } from "@/components/public/split-words";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Arabic course") };
}

export default async function ArabicCoursePage() {
  const translate = await getTranslations();
  return (
    <CourseDetail
      track="arabic"
      title={translate("Arabic")}
      lede={translate("Vocabulary, pronunciation and first sentences for children aged 8 to 12, starting from greetings and single words.")}
      overview={[
        translate("Each week begins with a 45-minute live class on Google Meet. The teacher introduces four or five new words with pictures and audio, then the group uses them in short sentences."),
        translate("On other days students complete short exercises: listening and choosing the right picture, matching words to pictures and building a phrase. Every word is written with full vowel marks, and a hint is available on each question. Answers given with a hint are recorded separately, so progress reflects what a student can recall unaided."),
        translate("One written assignment each week is marked out of 10, with a comment from the teacher on what to work on next."),
      ]}
      example={
        <section aria-labelledby="example-h" className="flex flex-col gap-3">
          <h2 id="example-h" data-reveal="words" className="font-display text-[28px] font-semibold">
            <SplitWords text={translate("Example lesson: “This is a book”")} />
          </h2>
          <p data-reveal="focus" className="max-w-[680px] text-muted-foreground">
            {translate("Week 2 introduces {{word}} (this is) with كِتَابٌ, قَلَمٌ, بَابٌ and بَيْتٌ. Try the first exercise:", { word: "هٰذَا" })}
          </p>
          <div data-reveal="zoom">
            <SampleWord />
          </div>
        </section>
      }
      assessment={[
        { label: translate("Homework"), weight: 40, detail: translate("One written assignment a week, marked out of 10 with a comment.") },
        { label: translate("Quizzes"), weight: 40, detail: translate("Practice exercises, marked automatically, and short oral checks in class.") },
        { label: translate("Class participation"), weight: 20, detail: translate("Marked by the teacher after each live class.") },
      ]}
      faq={[
        { q: translate("Does my child need to read Arabic already?"), a: translate("No. The course starts with greetings and single words. Children who already read Arabic letters still benefit from the speaking and sentence work.") },
        { q: translate("How much practice is there between classes?"), a: translate("About 10 to 15 minutes on days without a class. Students can stop at any point with Save and exit and continue from the same question later.") },
        { q: translate("How is homework marked?"), a: translate("Each assignment is marked out of 10 with one written next step. If the teacher allows a second attempt, the new mark replaces the first.") },
      ]}
    />
  );
}
