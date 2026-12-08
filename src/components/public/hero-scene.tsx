/**
 * Original illustration for the homepage hero (no third-party imagery).
 * A young learner, seen from behind, writes at a wooden desk in late-afternoon light:
 * a tall bookshelf, a large sunlit window, a pencil cup, Arabic flashcards and a
 * Qur'an resting on a wooden rehal. Rendered inline so the Arabic letters use the
 * page's Noto Naskh Arabic font.
 */
export function HeroScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1120 800"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-labelledby="hero-scene-title"
    >
      <title id="hero-scene-title">
        Illustration: a child seen from behind writes at a wooden desk beside a sunlit window, with a bookshelf, a pencil
        cup, Arabic flashcards and a Qur’an resting on a wooden stand.
      </title>
      <defs>
        <linearGradient id="hs-wall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#D9BD95" />
          <stop offset="0.55" stopColor="#E8D2AE" />
          <stop offset="1" stopColor="#CFAE82" />
        </linearGradient>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FCEFC9" />
          <stop offset="0.6" stopColor="#F8D99A" />
          <stop offset="1" stopColor="#EFC27A" />
        </linearGradient>
        <radialGradient id="hs-sun" cx="0.78" cy="0.32" r="0.6">
          <stop offset="0" stopColor="#FFF6D8" stopOpacity="1" />
          <stop offset="0.35" stopColor="#FFE7A6" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFE7A6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hs-beam" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF3CF" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFF3CF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hs-desk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B57744" />
          <stop offset="1" stopColor="#965B30" />
        </linearGradient>
        <linearGradient id="hs-apron" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7A4423" />
          <stop offset="1" stopColor="#5C3119" />
        </linearGradient>
        <linearGradient id="hs-shelf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6B3D22" />
          <stop offset="1" stopColor="#87522D" />
        </linearGradient>
        <linearGradient id="hs-sweater" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3F5A43" />
          <stop offset="0.7" stopColor="#557458" />
          <stop offset="1" stopColor="#8A9A62" />
        </linearGradient>
        <radialGradient id="hs-hair" cx="0.7" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#6A4127" />
          <stop offset="0.45" stopColor="#3B2416" />
          <stop offset="1" stopColor="#24150C" />
        </radialGradient>
        <linearGradient id="hs-warm" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD58A" stopOpacity="0.28" />
          <stop offset="1" stopColor="#7A3E16" stopOpacity="0.16" />
        </linearGradient>
        <filter id="hs-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <filter id="hs-blur2" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      {/* Wall */}
      <rect width="1120" height="800" fill="url(#hs-wall)" />

      {/* Window */}
      <g>
        <rect x="548" y="58" width="480" height="482" rx="10" fill="#7D4E2C" />
        <rect x="566" y="76" width="444" height="446" fill="url(#hs-sky)" />
        {/* garden beyond */}
        <path d="M566 380 C 640 340, 720 360, 790 335 C 860 310, 940 330, 1010 300 L1010 522 L566 522 Z" fill="#C9B47A" opacity="0.8" />
        <ellipse cx="640" cy="350" rx="70" ry="54" fill="#A9A266" opacity="0.85" />
        <ellipse cx="700" cy="372" rx="52" ry="40" fill="#9C9A5E" opacity="0.8" />
        <ellipse cx="955" cy="320" rx="86" ry="70" fill="#A7A066" opacity="0.7" />
        <path d="M566 430 C 700 400, 860 420, 1010 400 L1010 522 L566 522 Z" fill="#B9A56B" opacity="0.9" />
        <rect x="566" y="76" width="444" height="446" fill="url(#hs-sun)" />
        {/* mullions */}
        <rect x="781" y="76" width="14" height="446" fill="#7D4E2C" />
        <rect x="566" y="292" width="444" height="12" fill="#7D4E2C" />
        {/* sheer curtain, left */}
        <path d="M548 58 C 575 180, 552 330, 578 540 L548 540 Z" fill="#F7E8CC" opacity="0.85" />
        <path d="M1028 58 C 1006 200, 1030 360, 1004 540 L1028 540 Z" fill="#F7E8CC" opacity="0.8" />
        {/* sill */}
        <rect x="530" y="532" width="516" height="20" rx="4" fill="#8E5A33" />
      </g>

      {/* Sunbeams across the room */}
      <path d="M1010 90 L820 76 L120 800 L760 800 Z" fill="url(#hs-beam)" />
      <path d="M1000 300 L940 290 L560 800 L760 800 Z" fill="#FFF1C4" opacity="0.18" />

      {/* Bookshelf */}
      <g>
        <rect x="34" y="40" width="310" height="610" fill="url(#hs-shelf)" />
        <rect x="50" y="56" width="278" height="580" fill="#4E2A16" />
        {[180, 312, 444].map((y) => (
          <rect key={y} x="44" y={y} width="290" height="14" fill="#8B5530" />
        ))}
        {/* shelf 1 books */}
        <g>
          <rect x="62" y="92" width="22" height="88" fill="#8A4526" />
          <rect x="86" y="80" width="18" height="100" fill="#E7D3AE" />
          <rect x="106" y="100" width="26" height="80" fill="#2F5940" />
          <rect x="134" y="86" width="16" height="94" fill="#C4813E" />
          <rect x="152" y="96" width="24" height="84" fill="#6E3820" />
          <path d="M182 180 L208 102 L226 108 L200 180 Z" fill="#B99863" />
          <rect x="250" y="138" width="56" height="42" rx="6" fill="#B5683A" />
          <path d="M262 138 C 262 110, 296 110, 296 138" fill="#4C7350" />
          <path d="M278 120 C 272 98, 286 88, 292 100" fill="none" stroke="#3E6646" strokeWidth="5" strokeLinecap="round" />
        </g>
        {/* shelf 2 books */}
        <g>
          <rect x="62" y="226" width="20" height="86" fill="#2F5940" />
          <rect x="84" y="214" width="24" height="98" fill="#D9B98A" />
          <rect x="110" y="232" width="18" height="80" fill="#8A4526" />
          <rect x="130" y="220" width="22" height="92" fill="#3C3A55" opacity="0.9" />
          <rect x="154" y="236" width="16" height="76" fill="#C4813E" />
          <rect x="196" y="296" width="110" height="16" fill="#E7D3AE" />
          <rect x="202" y="280" width="98" height="16" fill="#8A4526" />
          <rect x="198" y="264" width="104" height="16" fill="#2F5940" />
        </g>
        {/* shelf 3 books */}
        <g>
          <rect x="62" y="360" width="26" height="84" fill="#C4813E" />
          <rect x="90" y="350" width="18" height="94" fill="#6E3820" />
          <rect x="110" y="364" width="22" height="80" fill="#E7D3AE" />
          <rect x="134" y="354" width="20" height="90" fill="#2F5940" />
          <rect x="156" y="368" width="24" height="76" fill="#8A4526" />
          <rect x="182" y="358" width="16" height="86" fill="#D9B98A" />
          <rect x="236" y="384" width="70" height="60" rx="8" fill="#E9DCC3" />
          <rect x="246" y="394" width="50" height="40" rx="4" fill="#C9A77A" />
        </g>
        {/* shelf 4: baskets */}
        <rect x="64" y="500" width="120" height="76" rx="8" fill="#B3824F" />
        <path d="M64 520 H184 M64 540 H184 M64 560 H184" stroke="#946538" strokeWidth="3" />
        <rect x="196" y="508" width="118" height="68" rx="8" fill="#B3824F" />
        <path d="M196 528 H314 M196 548 H314" stroke="#946538" strokeWidth="3" />
        {/* sunlight on shelf edge */}
        <rect x="318" y="40" width="26" height="610" fill="#F2C88C" opacity="0.35" />
      </g>

      {/* Window seat cushions, far right */}
      <g>
        <path d="M1010 560 C 1040 520, 1110 520, 1120 540 L1120 640 L1004 640 Z" fill="#C46E43" />
        <path d="M1020 548 C 1030 520, 1070 512, 1098 524" fill="none" stroke="#E39A6A" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
        <rect x="960" y="560" width="160" height="80" rx="18" fill="#E8D1AE" />
      </g>

      {/* Desk top and apron */}
      <path d="M0 610 L1120 610 L1120 660 L0 660 Z" fill="url(#hs-desk)" />
      <path d="M0 610 L1120 610 L1120 618 L0 618 Z" fill="#D0955D" opacity="0.7" />
      <path d="M40 630 C 300 624, 520 640, 820 632 M120 648 C 400 642, 700 654, 1080 644" stroke="#8C532B" strokeWidth="2" fill="none" opacity="0.55" />
      <rect x="0" y="660" width="1120" height="140" fill="url(#hs-apron)" />
      <path d="M0 660 H1120" stroke="#4A2612" strokeWidth="3" />

      {/* Rehal with an open Qur'an (left of desk) */}
      <g>
        <ellipse cx="402" cy="616" rx="104" ry="12" fill="#5A2F15" opacity="0.35" filter="url(#hs-blur2)" />
        {/* crossed legs of the stand */}
        <path d="M322 612 L470 488 L486 498 L340 616 Z" fill="#7A431F" />
        <path d="M482 612 L334 488 L318 498 L464 616 Z" fill="#94562A" />
        {/* open book pages, V shape */}
        <path d="M402 520 L300 470 L300 438 L402 486 Z" fill="#1F4A33" />
        <path d="M402 520 L504 470 L504 438 L402 486 Z" fill="#245639" />
        <path d="M402 486 L306 440 C 330 424, 372 428, 402 450 Z" fill="#FBF3E2" />
        <path d="M402 486 L498 440 C 474 424, 432 428, 402 450 Z" fill="#FFF8EA" />
        <path d="M402 450 V 486" stroke="#C9A76A" strokeWidth="2" />
        <path d="M322 444 C 346 436, 372 440, 394 454 M498 444 C 474 436, 448 440, 410 454" stroke="#C9A55C" strokeWidth="2" fill="none" />
        <path d="M330 452 L388 470 M336 460 L388 476 M474 452 L416 470 M468 460 L416 476" stroke="#7B6A58" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
      </g>

      {/* Child (seen from behind) */}
      <g>
        <ellipse cx="640" cy="615" rx="170" ry="16" fill="#5A2F15" opacity="0.28" filter="url(#hs-blur2)" />
        {/* notebook */}
        <path d="M560 608 L716 604 L742 624 L548 628 Z" fill="#FFFBF2" />
        <path d="M640 606 L646 626" stroke="#D8C7A8" strokeWidth="2" />
        {/* torso */}
        <path d="M520 640 C 520 560, 538 486, 578 462 C 600 450, 680 450, 702 462 C 742 486, 760 560, 760 640 Z" fill="url(#hs-sweater)" />
        {/* arms reaching forward to the desk */}
        <path d="M560 500 C 532 540, 540 590, 590 606 L612 596 C 584 578, 584 540, 596 512 Z" fill="#3F5A43" />
        <path d="M720 500 C 752 540, 752 588, 700 606 L680 596 C 706 578, 706 540, 690 512 Z" fill="#6D865F" />
        {/* collar */}
        <path d="M600 462 C 620 476, 660 476, 680 462 C 666 456, 614 456, 600 462 Z" fill="#2F4733" />
        {/* neck */}
        <path d="M622 430 L658 430 L662 462 L618 462 Z" fill="#B97E57" />
        {/* head with hair */}
        <ellipse cx="640" cy="378" rx="66" ry="72" fill="url(#hs-hair)" />
        <path d="M692 330 C 716 362, 712 412, 690 440" fill="none" stroke="#E8A660" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
        <path d="M600 322 C 620 306, 660 306, 678 318" fill="none" stroke="#6E4428" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        <path d="M588 360 C 590 340, 604 324, 618 318" fill="none" stroke="#4B2E1B" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        {/* ears */}
        <ellipse cx="576" cy="392" rx="8" ry="14" fill="#A86C47" />
        <ellipse cx="705" cy="392" rx="8" ry="14" fill="#C88A5E" />
        {/* rim light on shoulder */}
        <path d="M704 466 C 736 490, 752 540, 756 600" fill="none" stroke="#E7C27D" strokeWidth="6" strokeLinecap="round" opacity="0.6" />
        {/* pencil in hand */}
        <path d="M690 600 L724 576" stroke="#E2A23B" strokeWidth="5" strokeLinecap="round" />
        <path d="M724 576 L730 572" stroke="#3A2618" strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* Chair back in front of the child */}
      <g>
        <rect x="548" y="560" width="184" height="16" rx="6" fill="#8D5229" />
        <rect x="556" y="576" width="14" height="224" fill="#7A431F" />
        <rect x="710" y="576" width="14" height="224" fill="#7A431F" />
        <rect x="600" y="576" width="10" height="84" fill="#8D5229" />
        <rect x="636" y="576" width="10" height="84" fill="#8D5229" />
        <rect x="672" y="576" width="10" height="84" fill="#8D5229" />
        <path d="M552 562 H728" stroke="#C9884F" strokeWidth="3" opacity="0.6" />
      </g>

      {/* Pencil cup */}
      <g>
        <ellipse cx="846" cy="612" rx="44" ry="8" fill="#5A2F15" opacity="0.3" filter="url(#hs-blur2)" />
        <path d="M790 502 L812 474 M842 500 L846 462 M870 504 L892 476 M820 500 L826 470" stroke="#2F5940" strokeWidth="8" strokeLinecap="round" />
        <path d="M846 462 L846 452" stroke="#3A2618" strokeWidth="5" strokeLinecap="round" />
        <path d="M812 474 L818 466" stroke="#3A2618" strokeWidth="5" strokeLinecap="round" />
        <path d="M790 502 L820 500" stroke="#E2A23B" strokeWidth="8" strokeLinecap="round" />
        <rect x="806" y="498" width="80" height="112" rx="10" fill="#B4562F" />
        <rect x="806" y="498" width="80" height="12" rx="6" fill="#C96A3F" />
        <rect x="852" y="510" width="20" height="96" rx="8" fill="#D27D50" opacity="0.6" />
      </g>

      {/* Arabic flashcards */}
      <g fontFamily="var(--font-arabic)" fontWeight="700" textAnchor="middle">
        <g transform="rotate(-8 950 590)">
          <rect x="900" y="548" width="104" height="72" rx="8" fill="#FFF9EF" stroke="#D7C8B5" strokeWidth="2" />
          <text x="952" y="600" fontSize="44" fill="#8A4526" lang="ar" direction="rtl">ب</text>
        </g>
        <g transform="rotate(6 1040 596)">
          <rect x="988" y="556" width="104" height="72" rx="8" fill="#FFF9EF" stroke="#D7C8B5" strokeWidth="2" />
          <text x="1040" y="608" fontSize="44" fill="#002F1C" lang="ar" direction="rtl">أ</text>
        </g>
        <g transform="rotate(-2 220 620)">
          <rect x="150" y="584" width="120" height="40" rx="7" fill="#FFF9EF" stroke="#D7C8B5" strokeWidth="2" />
          <text x="210" y="614" fontSize="26" fill="#492310" lang="ar" direction="rtl">كِتَاب</text>
        </g>
      </g>

      {/* Warm grade over everything */}
      <rect width="1120" height="800" fill="url(#hs-warm)" />
      <ellipse cx="900" cy="200" rx="300" ry="220" fill="#FFF0C6" opacity="0.18" filter="url(#hs-soft)" />
    </svg>
  );
}
