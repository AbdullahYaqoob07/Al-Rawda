import { redirect } from "next/navigation";

// Old bookmarks go to password sign-in. Never accept a legacy link as a credential.
export default function VerifyPage() {
  redirect("/family/sign-in");
}
