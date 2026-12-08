import type { Metadata } from "next";
import { VerifyLink } from "@/components/auth/verify-link";

export const metadata: Metadata = { title: "Signing you in" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return (
    <div className="container-marketing pb-8 pt-10">
      <VerifyLink token={sp.token ?? ""} next={sp.next ?? null} />
    </div>
  );
}
