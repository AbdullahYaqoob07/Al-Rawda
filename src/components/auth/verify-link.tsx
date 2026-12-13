"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AccessScreen, focusNextHeading, LinkButton, LoadingState } from "@/components/shared/states";
import { adoptServerUser, verifyMagicLink, type VerifyResult } from "@/lib/actions";
import { verifySignInLink, type AuthMode } from "@/lib/auth-client";
import { getState } from "@/lib/store";
import { safeNext } from "@/lib/utils";

/** Reads the one-time token from `#token=…` (server sign-in links). */
function fragmentToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
}

export function VerifyLink({ demoToken, next, mode }: { demoToken: string; next: string | null; mode: AuthMode }) {
  const router = useRouter();
  const [result, setResult] = React.useState<VerifyResult | { ok: false; reason: "error" } | null>(null);
  const ran = React.useRef(false);
  const role = React.useMemo(() => {
    if (mode !== "demo") return next?.startsWith("/teach") ? "teacher" : "family";
    if (typeof window === "undefined") return null;
    return getState().magicLinks.find((l) => l.token === demoToken)?.role ?? null;
  }, [demoToken, next, mode]);

  React.useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (mode !== "demo") {
      // Server sign-in: take the token from the fragment, then remove it (and any query token) from the
      // address bar and history before exchanging it by POST.
      const token = fragmentToken();
      window.history.replaceState(null, "", `/sign-in/verify${next ? `?next=${encodeURIComponent(next)}` : ""}`);
      if (mode === "unavailable") return;
      verifySignInLink(token)
        .then((user) => {
          if (!user) return setResult({ ok: false, reason: "expired" });
          adoptServerUser(user);
          setResult({ ok: true, role: user.role });
          focusNextHeading();
          router.replace(user.role === "teacher" ? safeNext(next, "/teach", "/teach") : safeNext(next, "/family", "/family"));
        })
        .catch(() => setResult({ ok: false, reason: "error" }));
      return;
    }
    verifyMagicLink(demoToken)
      .then((r) => {
        setResult(r);
        if (r.ok) {
          focusNextHeading();
          const dest = r.role === "teacher" ? safeNext(next, "/teach", "/teach") : safeNext(next, "/family", "/family");
          router.replace(dest);
        }
      })
      .catch(() => setResult({ ok: false, reason: "error" }));
  }, [demoToken, next, router, mode]);

  // A new link opened in this same tab only changes the fragment (same path and query), which doesn't load
  // the page again. Start over so the new token is read and exchanged.
  React.useEffect(() => {
    if (mode === "demo") return;
    const onHashChange = () => {
      if (fragmentToken()) window.location.reload();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [mode]);

  if (mode !== "unavailable" && (!result || result.ok)) return <LoadingState label="Checking your sign-in link…" rows={1} />;

  const retryHref = role === "family" ? `/family/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}` : `/sign-in?role=teacher${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  return (
    <AccessScreen
      title="This sign-in link didn’t work"
      actions={
        <>
          <LinkButton href={retryHref}>Send a new link</LinkButton>
          <LinkButton href="/" variant="secondary">
            Back to home
          </LinkButton>
        </>
      }
    >
      <p>
        Links work once and expire after 15 minutes. If the email isn’t set up for this area, the link won’t open it either.
        Ask for a new link to try again.
      </p>
    </AccessScreen>
  );
}
