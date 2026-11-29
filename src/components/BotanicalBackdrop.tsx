import { useState } from 'react';

export function BrandCrest({ className = '' }: { className?: string }) {
  const [imgError, setImgError] = useState(false);

  if (!imgError) {
    return (
      <div
        className={`rounded-full overflow-hidden bg-[#F4F3E6] border border-[#D9D0BA]/90 shadow-sm shrink-0 ${className}`}
      >
        <img
          src="/assets/bein-lebein-logo.png"
          alt="בין לבין — מרחבים לנשים"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 120 120"
      className={`rounded-full shrink-0 ${className}`}
      role="img"
      aria-label="בין לבין - מרחבים לנשים"
    >
      <circle cx="60" cy="60" r="56" fill="#F4F3E6" stroke="#D9D0BA" strokeWidth="1.5" />
      <ellipse cx="60" cy="44" rx="31" ry="12.5" fill="#0F433E" />
      <text
        x="60"
        y="48"
        textAnchor="middle"
        fill="#FAF5E8"
        fontSize="11"
        fontWeight="700"
        fontFamily="Rubik, sans-serif"
      >
        בין לבין
      </text>
      <text
        x="60"
        y="68"
        textAnchor="middle"
        fill="#0F433E"
        fontSize="8.5"
        fontWeight="700"
        fontFamily="Rubik, sans-serif"
      >
        מרחבים לנשים
      </text>
    </svg>
  );
}

export function HeartDivider() {
  return (
    <div className="flex items-center gap-3 py-1" aria-hidden="true">
      <div className="h-[1.5px] flex-1 bg-gradient-to-l from-[#E89B25]/70 to-transparent rounded-full" />
      <svg viewBox="0 0 24 22" className="w-4 h-4 shrink-0">
        <path
          d="M12 20.2C12 20.2 2 13.8 2 6.8C2 3.6 4.5 1.2 7.5 1.2C9.4 1.2 11.1 2.2 12 3.7C12.9 2.2 14.6 1.2 16.5 1.2C19.5 1.2 22 3.6 22 6.8C22 13.8 12 20.2 12 20.2Z"
          fill="#E0634B"
        />
      </svg>
      <div className="h-[1.5px] flex-1 bg-gradient-to-r from-[#E89B25]/70 to-transparent rounded-full" />
    </div>
  );
}

export function FlyerButterflyAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 72"
      className={className}
      aria-hidden="true"
    >
      {/* Coral dashed heart-loop flight trail matching the flyer */}
      <path
        d="M112 52 C92 62, 68 58, 60 44 C54 34, 62 22, 70 28 C74 31, 72 39, 64 41 C54 43, 45 31, 51 22 C56 15, 65 18, 63 26"
        fill="none"
        stroke="#E0634B"
        strokeWidth="1.6"
        strokeDasharray="3.5 3.5"
        strokeLinecap="round"
      />
      <path
        d="M46 25 C36 22, 29 22, 24 24"
        fill="none"
        stroke="#E0634B"
        strokeWidth="1.6"
        strokeDasharray="3.5 3.5"
        strokeLinecap="round"
      />
      {/* Monarch butterfly */}
      <g transform="translate(22, 25) rotate(-14)">
        <path
          d="M0 0 C-9 -14, -21 -11, -17 1 C-14 8, -4 7, 0 3 C4 7, 14 8, 17 1 C21 -11, 9 -14, 0 0 Z"
          fill="#F2A33C"
          stroke="#1E2B28"
          strokeWidth="1.4"
        />
        <path
          d="M-3 -2 C-9 -8, -14 -6, -12 0 M3 -2 C9 -8, 14 -6, 12 0"
          fill="none"
          stroke="#1E2B28"
          strokeWidth="0.9"
          opacity="0.7"
        />
        <path
          d="M0 3 C-7 5, -11 13, -5 15 C-1 16, 0 9, 0 3 C0 9, 1 16, 5 15 C11 13, 7 5, 0 3 Z"
          fill="#E0634B"
          stroke="#1E2B28"
          strokeWidth="1.2"
        />
        <line x1="0" y1="-4" x2="0" y2="11" stroke="#1E2B28" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M-1 -4 Q-4 -9 -7 -10 M1 -4 Q4 -9 7 -10" fill="none" stroke="#1E2B28" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function BotanicalBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Top-right watercolor sweeps + eucalyptus leaf sprig + polka dots */}
      <svg
        viewBox="0 0 600 600"
        className="absolute -top-20 -right-24 w-[320px] h-[320px] sm:w-[470px] sm:h-[470px] opacity-55"
      >
        <path
          d="M600,0 L600,370 C505,335 425,270 385,185 C345,105 255,65 175,0 Z"
          fill="#E0634B"
          opacity="0.18"
        />
        <path
          d="M600,0 L600,275 C515,250 455,185 415,115 C380,55 315,20 255,0 Z"
          fill="#F2B34B"
          opacity="0.22"
        />
        <path
          d="M600,0 L600,200 C535,182 490,130 465,68 C450,30 425,10 390,0 Z"
          fill="#5C9B8F"
          opacity="0.26"
        />
        {/* Eucalyptus sprig top-right */}
        <g stroke="#295950" fill="#3D786C" opacity="0.65">
          <path d="M560,15 C515,65 480,115 445,175" fill="none" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="520" cy="48" rx="22" ry="9" transform="rotate(-35 520 48)" />
          <ellipse cx="535" cy="78" rx="20" ry="8.5" transform="rotate(20 535 78)" />
          <ellipse cx="492" cy="86" rx="23" ry="9.5" transform="rotate(-40 492 86)" />
          <ellipse cx="508" cy="122" rx="21" ry="8.5" transform="rotate(18 508 122)" />
          <ellipse cx="465" cy="130" rx="22" ry="9" transform="rotate(-42 465 130)" />
          <ellipse cx="472" cy="166" rx="18" ry="8" transform="rotate(14 472 166)" />
        </g>
        {/* Golden polka dots cluster */}
        <g fill="#E89B25" opacity="0.55">
          <circle cx="380" cy="46" r="4.2" />
          <circle cx="398" cy="38" r="3.2" />
          <circle cx="415" cy="52" r="4.5" />
          <circle cx="390" cy="65" r="3.6" />
          <circle cx="366" cy="60" r="2.8" />
          <circle cx="412" cy="74" r="3.4" />
        </g>
      </svg>

      {/* Top-left watercolor curve + leaf sprig */}
      <svg
        viewBox="0 0 520 520"
        className="absolute -top-20 -left-24 w-[280px] h-[280px] sm:w-[430px] sm:h-[430px] opacity-50"
      >
        <path
          d="M0,0 L290,0 C245,85 185,145 105,185 C52,210 22,255 0,320 Z"
          fill="#5C9B8F"
          opacity="0.24"
        />
        <path
          d="M0,0 L195,0 C170,68 120,120 58,150 C25,165 10,195 0,228 Z"
          fill="#E89B25"
          opacity="0.2"
        />
        <g stroke="#295950" fill="#4E8B7E" opacity="0.6">
          <path d="M35,10 C82,62 120,115 155,172" fill="none" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="75" cy="42" rx="20" ry="8.5" transform="rotate(35 75 42)" />
          <ellipse cx="58" cy="74" rx="19" ry="8" transform="rotate(-18 58 74)" />
          <ellipse cx="105" cy="84" rx="22" ry="9" transform="rotate(38 105 84)" />
          <ellipse cx="90" cy="118" rx="19" ry="8" transform="rotate(-15 90 118)" />
          <ellipse cx="136" cy="126" rx="20" ry="8.5" transform="rotate(40 136 126)" />
        </g>
        <g fill="#E0634B" opacity="0.45">
          <circle cx="170" cy="36" r="3.8" />
          <circle cx="188" cy="48" r="3" />
          <circle cx="165" cy="56" r="3.4" />
        </g>
      </svg>

      {/* Bottom sweeping layered hills matching the flyer base */}
      <svg
        viewBox="0 0 1440 260"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 right-0 w-full h-36 sm:h-52 opacity-50"
      >
        <path
          d="M0,175 C240,105 480,215 740,160 C1000,105 1240,190 1440,125 L1440,260 L0,260 Z"
          fill="#C9DFD7"
          opacity="0.7"
        />
        <path
          d="M0,205 C320,160 620,245 940,190 C1180,150 1330,205 1440,175 L1440,260 L0,260 Z"
          fill="#5C9B8F"
          opacity="0.34"
        />
        <path
          d="M0,230 C420,200 880,252 1440,200 L1440,260 L0,260 Z"
          fill="#F2B34B"
          opacity="0.25"
        />
      </svg>
    </div>
  );
}

export function GameMotifIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 300 145"
      className={`w-full max-w-[280px] h-auto ${className}`}
      aria-hidden="true"
    >
      {/* Soft shadow beneath cards and die */}
      <ellipse cx="145" cy="126" rx="110" ry="10" fill="#0F433E" opacity="0.07" />

      {/* 5-card fanned deck matching flyer colors */}
      <g transform="translate(96, 30) rotate(-22)">
        <rect x="0" y="0" width="54" height="76" rx="9" fill="#9B86A8" stroke="#FFFDF8" strokeWidth="2" />
      </g>
      <g transform="translate(114, 24) rotate(-12)">
        <rect x="0" y="0" width="54" height="76" rx="9" fill="#5C9B8F" stroke="#FFFDF8" strokeWidth="2" />
      </g>
      <g transform="translate(132, 21) rotate(-3)">
        <rect x="0" y="0" width="54" height="76" rx="9" fill="#E0634B" stroke="#FFFDF8" strokeWidth="2" />
      </g>
      <g transform="translate(150, 22) rotate(7)">
        <rect x="0" y="0" width="54" height="76" rx="9" fill="#F2B34B" stroke="#FFFDF8" strokeWidth="2" />
      </g>

      {/* Top cream card with continuous coral heart line-art */}
      <g transform="translate(168, 25) rotate(17)">
        <rect
          x="0"
          y="0"
          width="58"
          height="80"
          rx="10"
          fill="#FFFDF8"
          stroke="#D9D0BA"
          strokeWidth="1.6"
        />
        <rect
          x="5.5"
          y="5.5"
          width="47"
          height="69"
          rx="7"
          fill="none"
          stroke="#E5DEC9"
          strokeWidth="1"
        />
        <path
          d="M29 50 C29 50 15 40 15 30 C15 24 19.5 20.5 24 20.5 C27 20.5 29 23 29 25.5 C29 23 31 20.5 34 20.5 C38.5 20.5 43 24 43 30 C43 40 29 50 29 50 Z"
          fill="none"
          stroke="#E0634B"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Cream Die with 3D bevel & deep teal pips */}
      <g transform="translate(28, 56) rotate(-12)">
        <rect
          x="2"
          y="3"
          width="52"
          height="52"
          rx="11"
          fill="#E5DEC9"
        />
        <rect
          x="0"
          y="0"
          width="52"
          height="52"
          rx="11"
          fill="#FFFDF8"
          stroke="#D9D0BA"
          strokeWidth="1.6"
        />
        <circle cx="15" cy="15" r="3.6" fill="#0F433E" />
        <circle cx="37" cy="15" r="3.6" fill="#0F433E" />
        <circle cx="26" cy="26" r="3.6" fill="#0F433E" />
        <circle cx="15" cy="37" r="3.6" fill="#0F433E" />
        <circle cx="37" cy="37" r="3.6" fill="#0F433E" />
      </g>

      {/* Small golden butterfly perched above cards */}
      <path
        d="M225 46 C243 32, 260 32, 268 44"
        fill="none"
        stroke="#E0634B"
        strokeWidth="1.5"
        strokeDasharray="3.5 3.5"
        strokeLinecap="round"
      />
      <g transform="translate(274, 40) rotate(14)">
        <path
          d="M0 0 C-7 -9, -15 -7, -11 1 C-9 6, -2 5, 0 2 C2 5, 9 6, 11 1 C15 -7, 7 -9, 0 0 Z"
          fill="#F2B34B"
          stroke="#0F433E"
          strokeWidth="1.1"
        />
        <path
          d="M0 2 C-4 4, -7 9, -3 10 C-1 11, 0 6, 0 2 C0 6, 1 11, 3 10 C7 9, 4 4, 0 2 Z"
          fill="#E0634B"
          stroke="#0F433E"
          strokeWidth="0.9"
        />
      </g>
    </svg>
  );
}
