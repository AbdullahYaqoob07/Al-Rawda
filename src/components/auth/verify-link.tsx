"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AccessScreen, focusNextHeading, LinkButton, LoadingState } from "@/components/shared/states";
import { verifyMagicLink, type VerifyResult } from "@/lib/actions";
import { getState } from "@/lib/store";
import { safeNext } from "@/lib/utils";

export function VerifyLink({ token, next }: { token: string; next: string | null }) {
  const router = useRouter();
  const [result, setResult] = React.useState<VerifyResult | { ok: false; reason: "error" } | null>(null);
  const ran = React.useRef(false);
  const role = React.useMemo(() => {
    if (typeof window === "undefined") return null;
    return getState().magicLinks.find((l) => l.token === token)?.role ?? null;
  }, [token]);

  React.useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    verifyMagicLink(token)
      .then((r) => {
        setResult(r);
        if (r.ok) {
          focusNextHeading();
          const dest = r.role === "teacher" ? safeNext(next, "/teach", "/teach") : safeNext(next, "/family", "/family");
          router.replace(dest);
        }
      })
      .catch(() => setResult({ ok: false, reason: "error" }));
  }, [token, next, router]);

  if (!result || result.ok) return <LoadingState label="Checking your sign-in link…" rows={1} />;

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
