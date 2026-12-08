import type { Metadata } from "next";
import { CourseDetail } from "@/components/public/course-detail";
import { SampleWord } from "@/components/public/sample-word";

export const metadata: Metadata = { title: "Arabic course" };

export default function ArabicCoursePage() {
  return (
    <CourseDetail
      track="arabic"
      title="Arabic"
      lede="First words and sentences for children aged 8 to 12, taught in small steps they can practise alone."
      overview={[
        "Each week starts with a 45-minute live class. The teacher introduces four or five new words with pictures, sounds and gestures, then the group builds simple sentences together.",
        "Between classes, children practise in short sessions: listen to a word, choose the picture, match words to pictures and build a phrase. Every word is shown with full vowel marks, and a hint is always one tap away. We count hint-assisted answers separately so the progress view stays honest.",
        "One short written assignment each week gets a personal next step from the teacher.",
      ]}
      example={
        <section aria-labelledby="example-h" className="flex flex-col gap-3">
          <h2 id="example-h" className="font-display text-[28px] font-semibold">
            Example lesson: “This is a book”
          </h2>
          <p className="max-w-[680px] text-muted-foreground">
            Week 2 introduces <span lang="ar" dir="rtl" className="font-arabic text-[20px] text-foreground">هٰذَا</span> (this is)
            with كِتَابٌ, قَلَمٌ, بَابٌ and بَيْتٌ. Try the first practice card:
          </p>
          <SampleWord />
        </section>
      }
      faq={[
        { q: "Does my child need to read Arabic already?", a: "No. The pilot starts from greetings and single words. Children who already read Arabic letters still enjoy the speaking and sentence work." },
        { q: "How long is daily practice?", a: "About 10 to 15 minutes on non-class days. Children can stop at any point with Save and exit and pick up at the same question." },
        { q: "Is there homework?", a: "One short assignment a week, usually writing three sentences. The teacher replies with one concrete next step." },
      ]}
    />
  );
}
