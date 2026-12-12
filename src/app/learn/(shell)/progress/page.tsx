import { redirect } from "next/navigation";

/** Progress now lives under Grades (Skills tab). Kept so old links keep working. */
export default function ProgressRedirect() {
  redirect("/learn/grades?view=skills");
}
