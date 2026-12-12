"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Queue filters live in the URL so Back and refresh restore them (spec 14). */
export function useUrlFilters<K extends string>(keys: readonly K[], storageKey: string) {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const values = Object.fromEntries(keys.map((k) => [k, sp.get(k) ?? ""])) as Record<K, string>;
  const qs = sp.toString();
  useEffect(() => {
    sessionStorage.setItem(storageKey, qs);
  }, [storageKey, qs]);

  function setMany(patch: Partial<Record<K, string>>) {
    const next = new URLSearchParams(sp.toString());
    for (const [key, value] of Object.entries(patch) as [K, string | undefined][]) {
      if (!value || value === "all") next.delete(key);
      else next.set(key, value);
    }
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }
  function set(key: K, value: string) {
    setMany({ [key]: value } as Partial<Record<K, string>>);
  }
  function reset() {
    router.replace(pathname, { scroll: false });
  }
  const active = keys.some((k) => values[k]);
  return { values, set, setMany, reset, active };
}

export function backToList(base: string, storageKey: string) {
  if (typeof window === "undefined") return base;
  const q = sessionStorage.getItem(storageKey);
  return q ? `${base}?${q}` : base;
}
