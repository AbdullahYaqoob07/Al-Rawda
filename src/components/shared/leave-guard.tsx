"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/ui/overlays";

/**
 * Asks before unsaved form changes are thrown away. Covers in-app links as well as
 * closing or reloading the tab. Links that open a new tab are left alone.
 */
export function LeaveGuard({ when }: { when: boolean }) {
  const { t: translate } = useTranslation();
  const [link, setLink] = React.useState<HTMLAnchorElement | null>(null);
  const allowed = React.useRef<HTMLAnchorElement | null>(null);

  React.useEffect(() => {
    if (!when) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || a === allowed.current || a.target === "_blank" || a.hasAttribute("download")) return;
      const to = new URL(a.href, location.href);
      // Another origin is a full page load, which beforeunload already covers.
      if (to.origin !== location.origin || (to.pathname === location.pathname && to.search === location.search)) return;
      e.preventDefault();
      e.stopPropagation();
      setLink(a);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [when]);

  return (
    <ConfirmDialog
      open={link !== null}
      onOpenChange={(open) => !open && setLink(null)}
      title={translate("Leave without saving?")}
      description={translate("Some of your changes haven’t been saved yet. If you leave now, they’ll be lost.")}
      confirmLabel={translate("Leave without saving")}
      cancelLabel={translate("Stay here")}
      destructive
      onConfirm={() => {
        const target = link;
        setLink(null);
        allowed.current = target;
        target?.click();
        allowed.current = null;
      }}
    />
  );
}
