import { cn } from "@/lib/utils";

/** Original track icons: Arabic flashcards, and a Qur’an resting on a rehal. */
export function ArabicCardsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-12", className)} aria-hidden="true" focusable="false">
      <rect x="10" y="16" width="30" height="36" rx="4" transform="rotate(-10 25 34)" fill="#FFF9EF" stroke="#8A4526" strokeWidth="2.4" />
      <rect x="24" y="12" width="30" height="36" rx="4" transform="rotate(8 39 30)" fill="#FFF9EF" stroke="#8A4526" strokeWidth="2.4" />
      <text x="40" y="38" fontSize="20" fontWeight="700" textAnchor="middle" fill="#8A4526" fontFamily="var(--font-arabic)" transform="rotate(8 39 30)">ب</text>
      <circle cx="40" cy="42" r="1.6" fill="#8A4526" transform="rotate(8 39 30)" />
    </svg>
  );
}

export function QuranStandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-12", className)} aria-hidden="true" focusable="false">
      <path d="M14 54 L48 26 M50 54 L16 26" stroke="#8A4526" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 36 L10 25 V18 L32 29 Z" fill="#8A4526" />
      <path d="M32 36 L54 25 V18 L32 29 Z" fill="#9C5530" />
      <path d="M32 29 L12 19 C 18 14, 27 15, 32 20 Z" fill="#FFF9EF" stroke="#8A4526" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 29 L52 19 C 46 14, 37 15, 32 20 Z" fill="#FFF9EF" stroke="#8A4526" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 20 V29" stroke="#8A4526" strokeWidth="1.6" />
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
