"use client";

import { toast } from "sonner";
import { signOut } from "@/lib/actions";
import { ApiError } from "@/lib/store";

const TOAST_ID = "sign-out-failed";

/**
 * Signs out and then runs `after` (navigation, confirmation). If the server can't confirm the session
 * ended, the person stays signed in and a toast says so, with Try again. Resolves true on success.
 */
export async function signOutWithFeedback(after?: () => void): Promise<boolean> {
  try {
    await signOut();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : "You’re still signed in. Try signing out again.", {
      id: TOAST_ID,
      duration: Infinity,
      action: { label: "Try again", onClick: () => void signOutWithFeedback(after) },
    });
    return false;
  }
  toast.dismiss(TOAST_ID);
  after?.();
  return true;
}
