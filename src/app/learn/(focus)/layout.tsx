"use client";

import { LanguageSwitch } from "@/components/shared/language-switch";
import { PageTransition } from "@/components/shared/motion";

/** Lesson, practice and assignment screens: same page transition as the classroom shell. */
export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageTransition>{children}</PageTransition>
      <footer className="flex justify-center border-t border-border py-2">
        <LanguageSwitch />
      </footer>
    </>
  );
}
