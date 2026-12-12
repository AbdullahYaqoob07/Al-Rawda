"use client";

import { PageTransition } from "@/components/shared/motion";

/** Lesson, practice and assignment screens: same page transition as the classroom shell. */
export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
