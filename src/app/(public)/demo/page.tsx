import type { Metadata } from "next";
import { DemoPanel } from "@/components/shared/demo-panel";

export const metadata: Metadata = { title: "Demo access" };

export default function DemoPage() {
  return (
    <div className="container-marketing pb-8 pt-6 lg:pt-10">
      <div className="mx-auto flex max-w-[820px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">Prototype</p>
          <h1 className="font-display text-[34px] font-semibold leading-tight sm:text-[44px]">Demo access</h1>
          <p className="text-muted-foreground">
            Everything here runs in your browser with sample data. No email is sent, no payment is taken and nothing leaves this
            device.
          </p>
        </div>
        <DemoPanel />
      </div>
    </div>
  );
}
