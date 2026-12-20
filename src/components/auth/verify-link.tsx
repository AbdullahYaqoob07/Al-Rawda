"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useAuthProgress } from "./auth-progress";
import { AccessScreen, focusNextHeading, LinkButton, LoadingState } from "@/components/shared/states";
import { verifyMagicLink, type VerifyResult } from "@/lib/actions";
import { type AuthMode } from "@/lib/auth-client";
import { getState } from "@/lib/store";
import { safeNext } from "@/lib/utils";

export function VerifyLink({ demoToken, next, mode }: { demoToken: string; next: string | null; mode: AuthMode }) {
  const { t: translate } = useTranslation();
  const { run, replace } = useAuthProgress();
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
    if (mode === "unavailable") return;

    void run("Signing in…", async () => {
      const verified: VerifyResult = mode === "demo" ? await verifyMagicLink(demoToken) : {ok:false,reason:"expired"};
      setResult(verified);
      if (verified.ok) {
        focusNextHeading();
        const root = verified.role === "teacher" ? "/teach" : "/family";
        replace(safeNext(next, root, root));
      }
    }).catch(() => setResult({ ok: false, reason: "error" }));
  }, [demoToken, mode, next, replace, run]);

  if (mode !== "unavailable" && (!result || result.ok)) return <LoadingState label={translate("Checking your sign-in link…")} rows={1} />;

  const retryHref = role === "family" ? `/family/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}` : `/sign-in?role=teacher${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  return (
    <AccessScreen
      title={translate("This sign-in link didn’t work")}
      actions={
        <>
          <LinkButton href={retryHref}>{translate("Send a new link")}</LinkButton>
          <LinkButton href="/" variant="secondary">
            {translate("Back to home")}
          </LinkButton>
        </>
      }
    >
      <p>
        {translate("Links work once and expire after 15 minutes. If the email isn’t set up for this area, the link won’t open it either. Ask for a new link to try again.")}
      </p>
    </AccessScreen>
  );
}
