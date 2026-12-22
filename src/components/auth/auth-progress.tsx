"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "@/components/ui/icons";
import { useTranslation } from "react-i18next";

type ProgressLabel = "Verifying code…" | "Sending code…" | "Signing in…" | "Signing out…" | "Opening classroom…";
type AuthProgress = {
  run<T>(label: ProgressLabel, operation: () => Promise<T>): Promise<T>;
  replace(href: string): void;
};

const ProgressContext = createContext<AuthProgress | null>(null);

export function AuthProgressProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [label, setLabel] = useState<ProgressLabel>("Signing in…");
  const [operations, setOperations] = useState(0);
  const [navigating, startTransition] = useTransition();
  const replace = useCallback((href: string) => startTransition(() => router.replace(href)), [router]);
  const run = useCallback(async <T,>(label: ProgressLabel, operation: () => Promise<T>) => {
    setLabel(label);
    setOperations((count) => count + 1);
    try {
      return await operation();
    } finally {
      setOperations((count) => count - 1);
    }
  }, []);
  const progress = useMemo(() => ({ run, replace }), [run, replace]);

  return (
    <ProgressContext value={progress}>
      {children}
      {operations > 0 || navigating ? <ProgressDialog label={label} /> : null}
    </ProgressContext>
  );
}

function ProgressDialog({ label }: { label: ProgressLabel }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="auth-progress-label" className="auth-progress" onCancel={(event) => event.preventDefault()}>
      <div className="flex items-center justify-center gap-3 px-6 py-5">
        <LoaderCircle className="size-5 shrink-0 text-primary motion-safe:animate-spin" aria-hidden="true" />
        <p id="auth-progress-label" role="status" className="font-semibold">{t(label)}</p>
      </div>
    </dialog>
  );
}

export function useAuthProgress() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error("Authentication progress requires AuthProgressProvider");
  return progress;
}
