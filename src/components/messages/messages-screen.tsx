"use client";

import * as React from "react";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { ConversationList, ConversationView } from "@/components/messages/conversation";
import type { Conversation } from "@/lib/messages";
import type { AppState } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Inbox beside the open conversation on large screens; one or the other on small ones. */
export function MessagesScreen({
  state,
  items,
  viewer,
  authorName,
  storageKey,
}: {
  state: AppState;
  items: Conversation[];
  viewer: "family" | "teacher";
  authorName: string;
  storageKey: string;
}) {
  const { values, set } = useUrlFilters(["enrollment"], storageKey);
  const chosen = items.find((c) => c.enrollment.id === values.enrollment);
  const open = chosen ?? items[0];

  return (
    <div className="grid min-w-0 overflow-hidden rounded-[22px] border border-border bg-card shadow-[0_18px_48px_-34px_rgba(73,35,16,0.5)] lg:grid-cols-[320px_minmax(0,1fr)]">
      <nav aria-label="Conversations" className={cn("min-w-0 border-border lg:border-e", chosen && "hidden lg:block")}>
        <p className="border-b border-border px-4 py-3 text-[12.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          {items.length} conversation{items.length === 1 ? "" : "s"}
        </p>
        <ConversationList items={items} selectedId={open?.enrollment.id} onSelect={(id) => set("enrollment", id)} viewer={viewer} />
      </nav>
      {open ? (
        <ConversationView
          key={`${open.enrollment.id}:${chosen ? "chosen" : "default"}`}
          state={state}
          conv={open}
          viewer={viewer}
          authorName={authorName}
          onBack={() => set("enrollment", "")}
          className={cn("anim-panel", !chosen && "hidden lg:flex")}
        />
      ) : null}
    </div>
  );
}
