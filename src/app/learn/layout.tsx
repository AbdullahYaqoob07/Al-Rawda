"use client";

import { AreaGuard } from "@/components/shell/guard";

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return <AreaGuard area="learn">{children}</AreaGuard>;
}
