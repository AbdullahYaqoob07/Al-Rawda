"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AccessScreen, LinkButton, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useSignOut } from "@/components/auth/sign-out";
import { adoptServerUser, sessionMatchesServerUser } from "@/lib/actions";
import { toast } from "sonner";
import { loadMaterials } from "@/lib/remote-materials";
import { loadCohorts } from "@/lib/remote-cohorts";
import { fetchAuthStatus, knownAuthMode } from "@/lib/auth-client";
import { governingEnrollment } from "@/lib/selectors";
import { getSession, setSession, useSession } from "@/lib/session";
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
  if (area === "learn") return `/sign-in?role=student&next=${next}`;
  return `/family/sign-in?next=${next}`;
}

type ServerCheck = "pending" | "ok" | "error";

/**
 * With server sign-in (D1), the teacher and family areas need a live server session.
 * The browser session is brought in line with it: adopted when the server has a signed-in adult,
 * cleared when it doesn't. A classroom (student) session is never upgraded to an adult one here.
 * With the fixture sign-in this resolves to "ok" without changing anything.
 */
function useServerSessionCheck(area: Area): [ServerCheck, () => void] {
  const adultArea = area !== "learn";
  const [check, setCheck] = React.useState<ServerCheck>(() => (!adultArea || knownAuthMode() === "demo" ? "ok" : "pending"));
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!adultArea || knownAuthMode() === "demo") return;
    let cancelled = false;
    fetchAuthStatus()
      .then((status) => {
        if (cancelled) return;
        const current = getSession();
        if (status.mode === "server" && status.user) {
          if (current?.role !== "student" && !sessionMatchesServerUser(status.user)) adoptServerUser(status.user);
        } else if (status.mode !== "demo" && current && current.role !== "student") {
          setSession(null);
        }
        setCheck("ok");
      })
      .catch(() => {
        if (!cancelled) setCheck("error");
      });
    return () => {
      cancelled = true;
    };
  }, [adultArea, attempt]);

  const retry = React.useCallback(() => {
    setCheck("pending");
    setAttempt((n) => n + 1);
  }, []);
  return [check, retry];
}

/**
 * Client-side entry gate. The proxy already handles signed-out direct links; this
 * re-checks role and enrollment against fixture state on every render, so a saved
 * link or a role switch is always re-validated.
 */
export function AreaGuard({ area, children }: { area: Area; children: React.ReactNode }) {
  const { t: translate } = useTranslation();
  const session = useSession();
  const state = useAppState();
  const pathname = usePathname();
  const router = useRouter();
  const signOutWithFeedback = useSignOut();
  const [serverCheck, retryServerCheck] = useServerSessionCheck(area);
  React.useEffect(() => {
    if (serverCheck !== "ok" || session?.role !== (area === "teach" ? "teacher" : area === "family" ? "family" : "student")) return;
    const controller = new AbortController();
    void (async () => {
      const mode = knownAuthMode() ?? (await fetchAuthStatus()).mode;
      if (mode === "server") await loadCohorts(controller.signal);
    })().catch(() => {
      if (!controller.signal.aborted) toast.error(translate("Couldn’t refresh cohorts. Reload to try again."));
    });
    return () => controller.abort();
  }, [area, pathname, serverCheck, session, translate]);
  React.useEffect(()=>{
    if(serverCheck!=="ok" || area==="family" || !session || session.role!==(area==="teach"?"teacher":"student")) return;
    const controller=new AbortController();
    void (async()=>{
      const mode=knownAuthMode()??(await fetchAuthStatus()).mode;
      if(mode==="server") await loadMaterials(controller.signal);
    })().catch(()=>{
      if(!controller.signal.aborted) toast.error(translate("Couldn’t refresh materials. Reload to try again."));
    });
    return ()=>controller.abort();
  },[area,pathname,serverCheck,session,translate]);

  const missingIdentity =
    !!session &&
    !!state &&
    ((session.role === "student" && !state.learners.some((l) => l.id === session.learnerId)) ||
      (session.role === "family" && !state.families.some((f) => f.id === session.familyId)));

  React.useEffect(() => {
    if (serverCheck !== "ok") return;
    if (session === null || missingIdentity) {
      // A browser session pointing at a learner or family that no longer exists locally is just dropped.
      // An adult's server session was already reconciled above (adopted again by email), and a classroom
      // session never has one: it was revoked before the child's session started.
      if (missingIdentity) setSession(null);
      router.replace(signInHref(area, pathname));
    }
  }, [serverCheck, session, missingIdentity, area, pathname, router]);

  if (serverCheck === "error") {
    return (
      <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
        <AccessScreen
          title={translate("We couldn’t check your sign-in")}
          actions={
            <>
              <Button onClick={retryServerCheck}>{translate("Try again")}</Button>
              <LinkButton href="/" variant="secondary">
                {translate("Back to home")}
              </LinkButton>
            </>
          }
        >
          <p>{translate("Check your connection, then try again.")}</p>
        </AccessScreen>
      </main>
    );
  }

  if (serverCheck === "pending" || session === undefined || state === null || session === null || missingIdentity) {
    return (
      <div className="mx-auto w-full max-w-[1100px] p-6">
        <LoadingState label={translate("Checking access…")} />
      </div>
    );
  }

  const wantRole = area === "learn" ? "student" : area === "teach" ? "teacher" : "family";
  if (session.role !== wantRole) {
    const home = roleHome[session.role];
    return (
      <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
        <AccessScreen
          title={translate("This page is part of {{area}}", { area: translate(areaLabel[area]) })}
          actions={
            <>
              <LinkButton href={home.href}>{translate(home.label)}</LinkButton>
              <Button
                variant="secondary"
                onClick={() => void signOutWithFeedback(signInHref(area, pathname))}
              >
                {translate("Sign out and switch")}
              </Button>
            </>
          }
        >
          <p>
            <strong>{translate(`You’re signed in with a ${session.role} account.`)}</strong>{" "}
            {translate("Each role has its own area. To open this page, sign out and sign in with the right role.")}
          </p>
          {session.role === "student" && area === "family" ? (
            <p className="mt-2">{translate("The family area needs a fresh sign-in from a parent or guardian.")}</p>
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
            title={translate("Your classroom isn’t open yet")}
            actions={
              <>
                <LinkButton href="/family/sign-in?next=/family">{translate("View enrollment status")}</LinkButton>
                <Button variant="secondary" onClick={() => void signOutWithFeedback("/")}>
                  {translate("Leave")}
                </Button>
              </>
            }
          >
            <p>
              {enr?.status === "pending"
                ? translate("Payment confirmation is pending. A parent or guardian can check the enrollment in the family area.")
                : translate("This learner doesn’t have a confirmed enrollment. A parent or guardian can check it in the family area.")}
            </p>
          </AccessScreen>
        </main>
      );
    }
  }

  return <Ctx.Provider value={{ state, session }}>{children}</Ctx.Provider>;
}
