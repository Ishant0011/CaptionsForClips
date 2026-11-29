/**
 * Original decorative folded ribbon artwork for the ClipCaptions homepage only.
 * Strictly pointer-transparent, hidden from assistive tech, and overflow-contained.
 */

export function HeroRibbonArtwork() {
  return (
    <div
      aria-hidden="true"
      data-testid="hero-decorative-layer"
      className="pointer-events-none absolute -inset-x-8 -bottom-10 -top-6 -z-10 overflow-hidden sm:-inset-x-12 lg:-inset-x-20"
    >
      {/* Subtle grounded charcoal-lime ambient falloff strictly behind the media */}
      <div
        className="cc-ribbon-enter absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 62% 54% at 50% 56%, rgba(221, 247, 106, 0.09) 0%, rgba(36, 40, 32, 0.24) 42%, rgba(9, 9, 11, 0) 76%)",
        }}
      />

      {/* DESKTOP COMPOSITION: two broad folded ribbons + fixed lime & gunmetal fragments */}
      <svg
        viewBox="0 0 1200 520"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        className="cc-ribbon-enter absolute inset-0 hidden h-full w-full lg:block"
      >
        <defs>
          {/* Left ribbon: muted olive-lime body fading into black at outer left edge */}
          <linearGradient id="cc-ribbon-olive-body" x1="20" y1="450" x2="540" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#09090B" stopOpacity="0" />
            <stop offset="18%" stopColor="#262F15" stopOpacity="0.88" />
            <stop offset="56%" stopColor="#3F4D20" stopOpacity="0.96" />
            <stop offset="84%" stopColor="#2A3316" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#12140D" stopOpacity="0.4" />
          </linearGradient>

          {/* Left ribbon underside shadow fold for 3D dimension */}
          <linearGradient id="cc-ribbon-olive-shadow" x1="80" y1="470" x2="480" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#09090B" stopOpacity="0" />
            <stop offset="28%" stopColor="#171C0D" stopOpacity="0.95" />
            <stop offset="72%" stopColor="#222A12" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0D0F0A" stopOpacity="0" />
          </linearGradient>

          {/* One illuminated lime fold highlight along the upper crest of the left ribbon */}
          <linearGradient id="cc-ribbon-olive-crest" x1="120" y1="365" x2="490" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DDF76A" stopOpacity="0" />
            <stop offset="32%" stopColor="#DDF76A" stopOpacity="0.42" />
            <stop offset="62%" stopColor="#DDF76A" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#DDF76A" stopOpacity="0" />
          </linearGradient>

          {/* Right ribbon: layered graphite fading into black at outer right edge */}
          <linearGradient id="cc-ribbon-graphite-body" x1="650" y1="150" x2="1185" y2="415" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1B1C22" stopOpacity="0.45" />
            <stop offset="24%" stopColor="#2B2D36" stopOpacity="0.94" />
            <stop offset="64%" stopColor="#22242C" stopOpacity="0.92" />
            <stop offset="86%" stopColor="#15161B" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </linearGradient>

          {/* Right ribbon inner fold shadow */}
          <linearGradient id="cc-ribbon-graphite-fold" x1="690" y1="220" x2="1120" y2="430" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#111216" stopOpacity="0.3" />
            <stop offset="45%" stopColor="#16181E" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </linearGradient>

          {/* Subtle silver rim edge along the right graphite ribbon fold */}
          <linearGradient id="cc-ribbon-silver-edge" x1="670" y1="168" x2="1150" y2="375" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E4E6EE" stopOpacity="0" />
            <stop offset="30%" stopColor="#E4E6EE" stopOpacity="0.34" />
            <stop offset="66%" stopColor="#D4D7E2" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E4E6EE" stopOpacity="0" />
          </linearGradient>

          {/* Soft viewport edge fade mask */}
          <linearGradient id="cc-edge-fade" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="8%" stopColor="white" stopOpacity="1" />
            <stop offset="92%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <mask id="cc-ribbon-viewport-mask">
            <rect x="0" y="0" width="1200" height="520" fill="url(#cc-edge-fade)" />
          </mask>
        </defs>

        <g mask="url(#cc-ribbon-viewport-mask)">
          {/* RIBBON 1 (LEFT): Broad olive-lime folded ribbon entering from lower left, curving up behind left frame */}
          <path
            d="M -20 470 C 92 430, 152 325, 224 235 C 296 145, 384 128, 535 162 L 520 250 C 392 222, 326 244, 268 318 C 210 392, 138 470, 26 510 Z"
            fill="url(#cc-ribbon-olive-shadow)"
          />
          <path
            d="M -10 426 C 96 382, 148 260, 226 178 C 304 96, 405 92, 558 134 L 542 206 C 406 168, 328 176, 262 248 C 196 320, 136 420, 22 470 Z"
            fill="url(#cc-ribbon-olive-body)"
          />
          {/* Illuminated olive-lime fold ridge */}
          <path
            d="M 48 394 C 130 342, 174 238, 240 170 C 308 100, 398 98, 532 132 L 526 154 C 400 122, 318 124, 255 188 C 192 252, 148 352, 66 408 Z"
            fill="url(#cc-ribbon-olive-crest)"
          />
          <path
            d="M 70 384 C 142 332, 182 234, 244 170 C 308 104, 396 102, 520 132"
            stroke="url(#cc-ribbon-olive-crest)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* One-shot luminous light sweep along the olive-lime fold crest on first load */}
          <path
            data-testid="hero-ribbon-light-sweep"
            d="M 70 384 C 142 332, 182 234, 244 170 C 308 104, 396 102, 520 132"
            stroke="#E7FB8C"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="cc-ribbon-sweep"
          />

          {/* RIBBON 2 (RIGHT): Layered graphite folded ribbon emerging behind right frame and tapering outward */}
          <path
            d="M 654 205 C 780 174, 886 218, 976 294 C 1048 355, 1118 394, 1218 408 L 1208 456 C 1094 440, 1018 396, 942 330 C 864 264, 774 236, 650 264 Z"
            fill="url(#cc-ribbon-graphite-fold)"
          />
          <path
            d="M 648 164 C 788 134, 898 182, 996 262 C 1068 320, 1134 354, 1222 364 L 1214 404 C 1114 392, 1042 354, 966 290 C 878 216, 782 184, 654 214 Z"
            fill="url(#cc-ribbon-graphite-body)"
          />
          {/* Subtle silver highlight along the upper graphite fold edge */}
          <path
            d="M 664 166 C 794 140, 900 186, 994 262 C 1062 318, 1126 350, 1206 362"
            stroke="url(#cc-ribbon-silver-edge)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </g>

        {/* Small fixed lime & gunmetal fragments around outer ribbon ends (center kept completely clear) */}
        <g className="cc-fragments-enter">
          {/* Left ribbon end fragments */}
          <rect
            x="92"
            y="148"
            width="13"
            height="13"
            rx="3"
            transform="rotate(-14 92 148)"
            fill="#DDF76A"
            fillOpacity="0.46"
          />
          <rect
            x="138"
            y="112"
            width="7"
            height="7"
            rx="1.5"
            transform="rotate(18 138 112)"
            fill="#5C606E"
            fillOpacity="0.62"
          />
          <polygon
            points="64,252 78,244 82,258 68,266"
            fill="#3D404B"
            fillOpacity="0.75"
          />
          <rect
            x="114"
            y="418"
            width="9"
            height="9"
            rx="2"
            transform="rotate(24 114 418)"
            fill="#DDF76A"
            fillOpacity="0.34"
          />

          {/* Right ribbon end fragments */}
          <rect
            x="1064"
            y="168"
            width="11"
            height="11"
            rx="2.5"
            transform="rotate(16 1064 168)"
            fill="#5C606E"
            fillOpacity="0.66"
          />
          <rect
            x="1116"
            y="224"
            width="8"
            height="8"
            rx="2"
            transform="rotate(-22 1116 224)"
            fill="#DDF76A"
            fillOpacity="0.44"
          />
          <polygon
            points="1034,376 1049,368 1054,380 1039,388"
            fill="#3D404B"
            fillOpacity="0.72"
          />
          <rect
            x="1096"
            y="418"
            width="6"
            height="6"
            rx="1.5"
            transform="rotate(12 1096 418)"
            fill="#9A9EAD"
            fillOpacity="0.36"
          />
        </g>
      </svg>

      {/* MOBILE (390px): One partial olive-lime ribbon curve behind the dominant clip + fewer fragments; trimmed cleanly below 360px */}
      <svg
        viewBox="0 0 420 460"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        className="cc-ribbon-enter absolute inset-0 hidden h-full w-full min-[360px]:block lg:hidden"
      >
        <defs>
          <linearGradient id="cc-mobile-ribbon-body" x1="0" y1="360" x2="410" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#09090B" stopOpacity="0" />
            <stop offset="22%" stopColor="#2B3617" stopOpacity="0.82" />
            <stop offset="68%" stopColor="#38451D" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="cc-mobile-ribbon-crest" x1="20" y1="330" x2="395" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DDF76A" stopOpacity="0" />
            <stop offset="38%" stopColor="#DDF76A" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#DDF76A" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M -24 352 C 62 308, 124 218, 212 162 C 296 108, 366 104, 444 128 L 434 188 C 362 166, 300 172, 226 220 C 148 270, 82 354, -8 400 Z"
          fill="url(#cc-mobile-ribbon-body)"
        />
        <path
          d="M 10 334 C 82 288, 138 208, 218 158 C 290 112, 354 108, 418 126"
          stroke="url(#cc-mobile-ribbon-crest)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        <g className="cc-fragments-enter">
          <rect
            x="22"
            y="112"
            width="8"
            height="8"
            rx="2"
            transform="rotate(-14 22 112)"
            fill="#DDF76A"
            fillOpacity="0.42"
          />
          <rect
            x="384"
            y="84"
            width="7"
            height="7"
            rx="1.5"
            transform="rotate(18 384 84)"
            fill="#5C606E"
            fillOpacity="0.55"
          />
          <rect
            x="376"
            y="346"
            width="8"
            height="8"
            rx="2"
            transform="rotate(-16 376 346)"
            fill="#DDF76A"
            fillOpacity="0.32"
          />
        </g>
      </svg>
    </div>
  );
}

export function ClosingRibbonArtwork() {
  return (
    <svg
      aria-hidden="true"
      data-testid="closing-ribbon-svg"
      viewBox="0 0 1200 380"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
    >
      <defs>
        <linearGradient id="cc-close-ribbon-olive" x1="700" y1="340" x2="1190" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#09090B" stopOpacity="0" />
          <stop offset="22%" stopColor="#35421B" stopOpacity="0.82" />
          <stop offset="68%" stopColor="#455522" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cc-close-ribbon-crest" x1="720" y1="310" x2="1170" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DDF76A" stopOpacity="0" />
          <stop offset="44%" stopColor="#DDF76A" stopOpacity="0.46" />
          <stop offset="78%" stopColor="#DDF76A" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#DDF76A" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cc-close-ribbon-graphite" x1="740" y1="40" x2="1195" y2="350" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#09090B" stopOpacity="0" />
          <stop offset="35%" stopColor="#2E303A" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Quieter folded ribbon echo framing the top-left and lower-right edges of the closing image */}
      <path
        d="M 700 356 C 818 292, 876 138, 1002 52 C 1068 8, 1138 14, 1210 28 L 1204 82 C 1138 68, 1078 66, 1018 106 C 908 180, 856 322, 742 384 Z"
        fill="url(#cc-close-ribbon-olive)"
      />
      <path
        d="M 728 338 C 836 276, 890 132, 1008 52 C 1068 12, 1134 18, 1196 30"
        stroke="url(#cc-close-ribbon-crest)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M 760 44 C 892 92, 1014 214, 1202 326 L 1186 364 C 998 250, 882 136, 748 84 Z"
        fill="url(#cc-close-ribbon-graphite)"
      />
    </svg>
  );
}
