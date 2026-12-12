import type { Metadata } from "next";
import { CourseDetail } from "@/components/public/course-detail";
import { SampleWord } from "@/components/public/sample-word";

export const metadata: Metadata = { title: "Arabic course" };

export default function ArabicCoursePage() {
  return (
    <CourseDetail
      track="arabic"
      title="Arabic"
      lede="Vocabulary, pronunciation and first sentences for children aged 8 to 12, starting from greetings and single words."
      overview={[
        "Each week begins with a 45-minute live class on Google Meet. The teacher introduces four or five new words with pictures and audio, then the group uses them in short sentences.",
        "On other days students complete short exercises: listening and choosing the right picture, matching words to pictures and building a phrase. Every word is written with full vowel marks, and a hint is available on each question. Answers given with a hint are recorded separately, so progress reflects what a student can recall unaided.",
        "One written assignment each week is marked out of 10, with a comment from the teacher on what to work on next.",
      ]}
      example={
        <section aria-labelledby="example-h" className="flex flex-col gap-3">
          <h2 id="example-h" className="font-display text-[28px] font-semibold">
            Example lesson: “This is a book”
          </h2>
          <p className="max-w-[680px] text-muted-foreground">
            Week 2 introduces <span lang="ar" dir="rtl" className="font-arabic text-[20px] text-foreground">هٰذَا</span> (this is)
            with كِتَابٌ, قَلَمٌ, بَابٌ and بَيْتٌ. Try the first exercise:
          </p>
          <SampleWord />
        </section>
      }
      assessment={[
        { label: "Homework", weight: 40, detail: "One written assignment a week, marked out of 10 with a comment." },
        { label: "Quizzes", weight: 40, detail: "Practice exercises, marked automatically, and short oral checks in class." },
        { label: "Class participation", weight: 20, detail: "Marked by the teacher after each live class." },
      ]}
      faq={[
        { q: "Does my child need to read Arabic already?", a: "No. The course starts with greetings and single words. Children who already read Arabic letters still benefit from the speaking and sentence work." },
        { q: "How much practice is there between classes?", a: "About 10 to 15 minutes on days without a class. Students can stop at any point with Save and exit and continue from the same question later." },
        { q: "How is homework marked?", a: "Each assignment is marked out of 10 with one written next step. If the teacher allows a second attempt, the new mark replaces the first." },
      ]}
    />
  );
}
