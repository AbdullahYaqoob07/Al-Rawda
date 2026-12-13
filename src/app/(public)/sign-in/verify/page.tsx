import type { Metadata } from "next";
import { VerifyLink } from "@/components/auth/verify-link";
import { authUi } from "@/server/auth";

export const metadata: Metadata = { title: "Signing you in" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { mode } = authUi();
  // Server sign-in links carry the token in the URL fragment, which only the browser sees. A token in the
  // query string is accepted only by the demo (fixture) sign-in.
  return (
    <div className="container-marketing pb-8 pt-10">
      <VerifyLink demoToken={mode === "demo" ? sp.token ?? "" : ""} next={sp.next ?? null} mode={mode} />
    </div>
  );
}
