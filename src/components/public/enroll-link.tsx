"use client";

import * as React from "react";
import Link from "next/link";
import { useSession } from "@/lib/session";

/** Signed-in parents go straight to the enrollment form; everyone else signs in first. */
export function EnrollLink(props: Omit<React.ComponentProps<typeof Link>, "href">) {
  const session = useSession();
  return <Link {...props} href={session?.role === "family" ? "/family/enroll" : "/family/sign-in?next=/family/enroll"} />;
}
