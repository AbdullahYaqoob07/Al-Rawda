"use client";

import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { signOut } from "@/lib/actions";
import { ApiError } from "@/lib/store";
import { useAuthProgress } from "./auth-progress";

const TOAST_ID = "sign-out-failed";

/** If the server can’t confirm the session ended, keep it active and offer a retry. */
export function useSignOut() {
  const { t } = useTranslation();
  const { run, replace } = useAuthProgress();

  return useCallback(async function signOutWithFeedback(after?: string | (() => void)): Promise<boolean> {
    return run("Signing out…", async () => {
      try {
        await signOut();
      } catch (error) {
        toast.error(t(error instanceof ApiError ? error.message : "You’re still signed in. Try signing out again."), {
          id: TOAST_ID,
          duration: Infinity,
          action: { label: t("Try again"), onClick: () => void signOutWithFeedback(after) },
        });
        return false;
      }
      toast.dismiss(TOAST_ID);
      if (typeof after === "string") replace(after);
      else after?.();
      return true;
    });
  }, [replace, run, t]);
}
