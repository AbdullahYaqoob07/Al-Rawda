"use client";

import { BookOpenText, CalendarDays, FolderOpen, GraduationCap, House, Languages } from "@/components/ui/icons";
import { WorkspaceShell } from "@/components/shell/workspace-shell";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { feedbackReady } from "@/lib/selectors";

export default function ClassroomShellLayout({ children }: { children: React.ReactNode }) {
  const { state, learner, cohort } = useLearnerData();
  const fb = feedbackReady(state, learner.id).length;
  return (
    <WorkspaceShell
      areaName="Classroom"
      homeHref="/learn"
      mobileNav="bottom"
      signOutLabel="Leave classroom"
      nav={[
        { href: "/learn", label: "Home", Icon: House, match: (p) => p === "/learn", badge: fb || undefined },
        { href: "/learn/schedule", label: "Schedule", Icon: CalendarDays },
        { href: "/learn/arabic", label: "Arabic", Icon: Languages },
        { href: "/learn/quran", label: "Qur’an", Icon: BookOpenText, match: (p) => p.startsWith("/learn/quran") || p.startsWith("/learn/stories") },
        { href: "/learn/grades", label: "Grades", Icon: GraduationCap, match: (p) => p.startsWith("/learn/grades") || p.startsWith("/learn/progress") },
        { href: "/learn/materials", label: "Materials", Icon: FolderOpen },
      ]}
      user={
        <span className="flex flex-col">
          <span className="font-semibold">{learner.displayName}</span>
          <span className="text-muted-foreground">{cohort.name.split("·")[0].trim()}</span>
        </span>
      }
    >
      {children}
    </WorkspaceShell>
  );
}
