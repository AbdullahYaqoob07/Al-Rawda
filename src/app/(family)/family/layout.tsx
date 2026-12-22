"use client";

import { useTranslation } from "react-i18next";
import { CalendarCheck, CalendarDays, GraduationCap, Home, MessagesSquare, UserRound } from "@/components/ui/icons";
import { AreaGuard, useFamily } from "@/components/shell/guard";
import { WorkspaceShell } from "@/components/shell/workspace-shell";
import { familyUnread } from "@/lib/messages";

function FamilyShell({ children }: { children: React.ReactNode }) {
  const { t: translate } = useTranslation();
  const { state, family } = useFamily();
  const unread = familyUnread(state, family.id);
  return (
    <WorkspaceShell
      areaName="Family"
      homeHref="/family"
      nav={[
        { href: "/family", label: "Overview", Icon: Home, match: (p) => p === "/family" || p.startsWith("/family/enroll") },
        { href: "/family/schedule", label: "Schedule", Icon: CalendarDays },
        { href: "/family/grades", label: "Grades", Icon: GraduationCap },
        { href: "/family/attendance", label: "Attendance", Icon: CalendarCheck },
        { href: "/family/messages", label: "Messages", Icon: MessagesSquare, badge: unread || undefined },
        { href: "/family/settings", label: "Account", Icon: UserRound },
      ]}
      user={
        <span className="flex flex-col">
          <span className="font-semibold">{family.adultName || translate("Parent or guardian")}</span>
          <span className="break-all text-muted-foreground">{family.email}</span>
        </span>
      }
    >
      {children}
    </WorkspaceShell>
  );
}

export default function FamilyLayout({ children }: { children: React.ReactNode }) {
  return (
    <AreaGuard area="family">
      <FamilyShell>{children}</FamilyShell>
    </AreaGuard>
  );
}
