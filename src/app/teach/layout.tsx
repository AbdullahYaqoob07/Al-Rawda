"use client";

import { BookOpenText, CalendarCheck, ClipboardCheck, FolderOpen, LayoutDashboard, MessagesSquare, NotebookPen, ReceiptText, UsersRound } from "@/components/ui/icons";
import { heldClasses, registerRoster, registerTaken } from "@/lib/attendance";
import { teacherUnread } from "@/lib/messages";
import { AreaGuard, useTeacher } from "@/components/shell/guard";
import { WorkspaceShell } from "@/components/shell/workspace-shell";

function TeacherShell({ children }: { children: React.ReactNode }) {
  const { state, teacher } = useTeacher();
  const pending = state.enrollments.filter((e) => e.status === "pending").length;
  const toReview = state.attempts.filter((a) => a.status === "submitted").length;
  const unread = teacherUnread(state);
  const registersDue = state.cohorts
    .filter((c) => registerRoster(state, c.id).length > 0)
    .flatMap((c) => heldClasses(state, c.id))
    .filter((l) => !registerTaken(state, l.id)).length;
  return (
    <WorkspaceShell
      areaName="Teacher workspace"
      homeHref="/teach"
      nav={[
        { href: "/teach", label: "Overview", Icon: LayoutDashboard, match: (p) => p === "/teach" },
        { href: "/teach/cohorts", label: "Cohorts", Icon: UsersRound },
        { href: "/teach/attendance", label: "Attendance", Icon: CalendarCheck, badge: registersDue || undefined },
        { href: "/teach/enrollments", label: "Enrollments", Icon: ReceiptText, badge: pending || undefined },
        { href: "/teach/messages", label: "Messages", Icon: MessagesSquare, badge: unread || undefined },
        { href: "/teach/lessons", label: "Lessons", Icon: NotebookPen },
        { href: "/teach/materials", label: "Materials", Icon: FolderOpen },
        { href: "/teach/stories", label: "Stories", Icon: BookOpenText },
        { href: "/teach/reviews", label: "Reviews", Icon: ClipboardCheck, badge: toReview || undefined },
      ]}
      user={
        <span className="flex flex-col">
          <span className="font-semibold">{teacher.name}</span>
          <span className="break-all text-muted-foreground">{teacher.email}</span>
        </span>
      }
    >
      {children}
    </WorkspaceShell>
  );
}

export default function TeachLayout({ children }: { children: React.ReactNode }) {
  return (
    <AreaGuard area="teach">
      <TeacherShell>{children}</TeacherShell>
    </AreaGuard>
  );
}
