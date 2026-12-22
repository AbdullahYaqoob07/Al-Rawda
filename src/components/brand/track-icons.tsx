import { cn } from "@/lib/utils";

/** Original track icons: Arabic flashcards, and a Qur’an resting on a rehal. */
export function ArabicCardsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-12", className)} aria-hidden="true" focusable="false">
      <g stroke="#164b34" strokeWidth="2.4" strokeLinejoin="round">
        <rect x="7" y="10" width="36" height="46" rx="5" transform="rotate(-12 25 33)" fill="#82b899" />
        <g transform="rotate(9 39 31)">
          <rect x="20" y="7" width="37" height="47" rx="5" fill="#fff9ef" />
          <path d="M27 15h12" stroke="#cc842d" strokeWidth="3" strokeLinecap="round" />
          <path d="M29 29q-6 14 18 5 3-1 0-10" fill="none" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="38" cy="44" r="2.3" fill="#164b34" stroke="none" />
        </g>
      </g>
    </svg>
  );
}

export function QuranStandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-12", className)} aria-hidden="true" focusable="false">
      <g strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <g stroke="#753e1c" fill="#d99d5b">
          <path d="m8 32 5-5 42 26-5 5Z" />
          <path d="m56 32-5-5L9 53l5 5Z" />
        </g>
        <g stroke="#164b34">
          <path fill="#55976c" d="M3 17q16-2 29 7 13-9 29-7v15L32 42 3 32Z" />
          <path fill="#fff9ef" d="M32 17Q21 8 7 10v17q14 1 25 10 11-9 25-10V10q-14-2-25 7Zm0 0v20" />
          <path fill="none" stroke="#bd7d30" d="M13 17q6 0 13 4m-13 2q6 0 13 4m12-6q7-4 13-4m-13 10q7-4 13-4" />
        </g>
      </g>
    </svg>
  );
}

export function TrackIconTile({ track, className }: { track: "arabic" | "quran"; className?: string }) {
  return (
    <span className={cn("grid size-[88px] shrink-0 place-items-center rounded-[16px] bg-syrup", className)}>
      {track === "arabic" ? <ArabicCardsIcon className="size-14" /> : <QuranStandIcon className="size-14" />}
    </span>
  );
}
