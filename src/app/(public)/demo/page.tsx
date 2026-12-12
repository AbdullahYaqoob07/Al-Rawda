import type { Metadata } from "next";
import { DemoPanel } from "@/components/shared/demo-panel";

export const metadata: Metadata = { title: "Demo access" };

export default function DemoPage() {
  return (
    <div className="container-marketing pb-8 pt-6 lg:pt-10">
      <div className="mx-auto flex max-w-[820px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[34px] font-semibold leading-tight sm:text-[44px]">Demo access</h1>
          <p className="text-muted-foreground">
            Sign in as a teacher, a parent or a student with the sample accounts below, and walk through each part of Al Rawda.
            Reset demo data returns everything to the starting point.
          </p>
        </div>
        <DemoPanel />
      </div>
    </div>
  );
}
