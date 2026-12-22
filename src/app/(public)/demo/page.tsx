import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { resolveAuth } from "@/server/auth";
import { DemoPanel } from "@/components/shared/demo-panel";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Demo access") };
}

export default async function DemoPage() {
  if (resolveAuth().mode !== "demo") notFound();
  const translate = await getTranslations();
  return (
    <div className="container-marketing pt-4 lg:pt-6">
      <div className="mx-auto flex max-w-[820px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[34px] font-semibold leading-tight sm:text-[44px]">{translate("Demo access")}</h1>
          <p className="text-muted-foreground">
            {translate("Try the app with sample data.")}
          </p>
        </div>
        <DemoPanel />
      </div>
    </div>
  );
}
