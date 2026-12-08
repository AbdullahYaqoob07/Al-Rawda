"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AccessScreen, LinkButton, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/actions";
import { governingEnrollment } from "@/lib/selectors";
import { useSession } from "@/lib/session";
import { useAppState } from "@/lib/store";
import type { AppState, Family, Learner, Session } from "@/lib/types";

type Area = "learn" | "teach" | "family";

interface GuardCtx {
  state: AppState;
  session: Session;
}
const Ctx = React.createContext<GuardCtx | null>(null);

export function useGuarded() {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useGuarded outside AreaGuard");
  return v;
}

export function useLearner(): { state: AppState; learner: Learner } {
  const { state, session } = useGuarded();
  if (session.role !== "student") throw new Error("not a learner session");
  const learner = state.learners.find((l) => l.id === session.learnerId)!;
  return { state, learner };
}

export function useFamily(): { state: AppState; family: Family } {
  const { state, session } = useGuarded();
  if (session.role !== "family") throw new Error("not a family session");
  const family = state.families.find((f) => f.id === session.familyId)!;
  return { state, family };
}

export function useTeacher() {
  const { state, session } = useGuarded();
  if (session.role !== "teacher") throw new Error("not a teacher session");
  return { state, teacher: session };
}

const areaLabel: Record<Area, string> = { learn: "the classroom", teach: "the teacher workspace", family: "the family area" };
const roleHome: Record<Session["role"], { href: string; label: string }> = {
  teacher: { href: "/teach", label: "Go to teacher workspace" },
  family: { href: "/family", label: "Go to family area" },
  student: { href: "/learn", label: "Back to classroom" },
};

function signInHref(area: Area, path: string) {
  const next = encodeURIComponent(path);
  if (area === "teach") return `/sign-in?role=teacher&next=${next}`;
  if (area === "learn") return `/sign-in?role=student&next=${next}`;
  return `/family/sign-in?next=${next}`;
}

/**
 * Client-side entry gate. The proxy already handles signed-out direct links; this
 * re-checks role and enrollment against fixture state on every render, so a saved
 * link or a role switch is always re-validated.
 */
export function AreaGuard({ area, children }: { area: Area; children: React.ReactNode }) {
  const session = useSession();
  const state = useAppState();
  const pathname = usePathname();
  const router = useRouter();

  const missingIdentity =
    !!session &&
    !!state &&
    ((session.role === "student" && !state.learners.some((l) => l.id === session.learnerId)) ||
      (session.role === "family" && !state.families.some((f) => f.id === session.familyId)));

  React.useEffect(() => {
    if (session === null || missingIdentity) {
      if (missingIdentity) signOut();
      router.replace(signInHref(area, pathname));
    }
  }, [session, missingIdentity, area, pathname, router]);

  if (session === undefined || state === null || session === null || missingIdentity) {
    return (
      <div className="mx-auto w-full max-w-[1100px] p-6">
        <LoadingState label="Checking access…" />
      </div>
    );
  }

  const wantRole = area === "learn" ? "student" : area === "teach" ? "teacher" : "family";
  if (session.role !== wantRole) {
    const home = roleHome[session.role];
    return (
      <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
        <AccessScreen
          title={`This page is part of ${areaLabel[area]}`}
          actions={
            <>
              <LinkButton href={home.href}>{home.label}</LinkButton>
              <Button
                variant="secondary"
                onClick={() => {
                  signOut();
                  router.replace(signInHref(area, pathname));
                }}
              >
                Sign out and switch
              </Button>
            </>
          }
        >
          <p>
            You’re signed in as a <strong>{session.role === "student" ? "student" : session.role}</strong>. Each role has its own
            area. To open this page, sign out and sign in with the right role.
          </p>
          {session.role === "student" && area === "family" ? (
            <p className="mt-2">The family area needs a fresh sign-in from a parent or guardian.</p>
          ) : null}
        </AccessScreen>
      </main>
    );
  }

  if (session.role === "student") {
    const enr = governingEnrollment(state, session.learnerId);
    if (enr?.status !== "confirmed") {
      return (
        <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
          <AccessScreen
            tone="pending"
            title="Your classroom isn’t open yet"
            actions={
              <>
                <LinkButton href="/family/sign-in?next=/family">View enrollment status</LinkButton>
                <Button variant="secondary" onClick={() => { signOut(); router.replace("/"); }}>
                  Leave
                </Button>
              </>
            }
          >
            <p>
              {enr?.status === "pending"
                ? "Payment confirmation is pending. A parent or guardian can check the enrollment in the family area."
                : "This learner doesn’t have a confirmed enrollment. A parent or guardian can check it in the family area."}
            </p>
          </AccessScreen>
        </main>
      );
    }
  }

  return <Ctx.Provider value={{ state, session }}>{children}</Ctx.Provider>;
}
