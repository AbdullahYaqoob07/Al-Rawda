import type { ReactNode } from "react";

function Illustration({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 56 56" className="size-12 shrink-0" aria-hidden="true" stroke="#083d2b" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" fill="#fff5dd">
      {children}
    </svg>
  );
}

export function LiveClassIcon() {
  return (
    <Illustration>
      <rect x="5" y="8" width="46" height="35" rx="4" />
      <rect x="9" y="12" width="38" height="27" rx="1" fill="#a9d8bd" />
      <path d="M14 38v-2a9 9 0 0 1 18 0v2" fill="#42785e" />
      <circle cx="23" cy="23" r="6" fill="#ffd69d" />
      <path d="M17 23a6 6 0 0 1 12 0l-5-4-7 4Z" fill="#684327" />
      <path d="M2 43h52l-4 5H6Z" fill="#edcd92" />
      <circle cx="44" cy="13" r="10" fill="#ffbc59" />
      <path d="m42 9 6 4-6 4Z" fill="#083d2b" />
    </Illustration>
  );
}

export function PracticeIcon() {
  return (
    <Illustration>
      <path d="M2 15h52v34H33l-5 3-5-3H2Z" fill="#edb45c" />
      <path d="M28 47Q18 41 5 44V10q14-3 23 4 9-7 23-4v34q-13-3-23 3Z" />
      <path d="M28 14v33M10 18q6-1 13 2m-13 5q6-1 13 2m-13 5q6-1 13 2" fill="none" stroke="#65977e" />
      <g transform="rotate(33 42 21)">
        <rect x="38" y="1" width="8" height="32" rx="2" fill="#ffbd55" />
        <path d="M38 8h8m-8 24h8l-4 9Z" />
      </g>
    </Illustration>
  );
}

export function MarkedWorkIcon() {
  return (
    <Illustration>
      <rect x="7" y="6" width="38" height="47" rx="5" fill="#e6ac55" />
      <rect x="11" y="10" width="30" height="39" rx="2" />
      <rect x="18" y="3" width="16" height="10" rx="3" fill="#a9d8bd" />
      <path d="m15 21 2 2 4-5m-6 11 2 2 4-5m4-5h10m-10 8h8M16 39h10" fill="none" />
      <circle cx="42" cy="40" r="12" fill="#a9d8bd" />
      <path d="m36 40 4 4 8-9" fill="none" strokeWidth="3" />
    </Illustration>
  );
}

export function ReportIcon() {
  return (
    <Illustration>
      <path d="M8 3h28l11 11v38H8Z" />
      <path d="M36 3v12h11M15 12h12m-12 6h8" fill="#edcd92" />
      <path d="M15 44V33h6v11Zm10 0V27h6v17Zm10 0V21h6v23Z" fill="#76b28d" />
      <circle cx="43" cy="39" r="11" fill="#ffbd55" />
      <path d="m39 39 3 3 5-6" fill="none" strokeWidth="2.6" />
    </Illustration>
  );
}
