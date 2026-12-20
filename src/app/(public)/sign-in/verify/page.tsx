import { redirect } from "next/navigation";
import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { VerifyLink } from "@/components/auth/verify-link";
import { authUi } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Signing you in") };
}

export default async function VerifyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { mode } = authUi();
  if (mode !== "demo") redirect(sp.next?.startsWith("/teach") ? "/sign-in?role=teacher" : "/family/sign-in");
  return (
    <div className="container-marketing pb-8 pt-10">
      <VerifyLink demoToken={sp.token ?? ""} next={sp.next ?? null} mode={mode} />
    </div>
  );
}
