"use client";

import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { signOutWithFeedback } from "./sign-out";
import { useSession } from "@/lib/session";
import { useAppState } from "@/lib/store";

/** Shown on sign-in screens when a session already exists, so roles can be switched deliberately. */
export function SignedInNotice() {
  const session = useSession();
  const state = useAppState();
  const router = useRouter();
  if (!session || !state) return null;
  let who = "";
  let href = "/";
  let area = "";
  if (session.role === "teacher") {
    who = `${session.name} (teacher)`;
    href = "/teach";
    area = "teacher workspace";
  } else if (session.role === "family") {
    const f = state.families.find((x) => x.id === session.familyId);
    who = f?.adultName || f?.email || "a family account";
    href = "/family";
    area = "family area";
  } else {
    const l = state.learners.find((x) => x.id === session.learnerId);
    who = `${l?.displayName ?? "a learner"} (student)`;
    href = "/learn";
    area = "classroom";
  }
  return (
    <Alert
      tone="info"
      title={`You’re signed in as ${who}`}
      action={
        <>
          <Button size="sm" onClick={() => router.push(href)}>
            Go to {area}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void signOutWithFeedback()}>
            Sign out to switch
          </Button>
        </>
      }
    >
      Signing in with another role replaces this session in this browser. Your demo data stays as it is.
    </Alert>
  );
}
