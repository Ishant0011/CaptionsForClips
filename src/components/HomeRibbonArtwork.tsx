import Image from "next/image";

/**
 * Illuminated chrome film-strip background artwork for the ClipCaptions homepage only.
 * Built around the optimized `/images/hero-film-ribbons.webp` asset.
 * Strictly pointer-transparent, hidden from assistive tech, and overflow-contained.
 */

export function HeroRibbonArtwork() {
  return (
    <div
      aria-hidden="true"
      data-testid="hero-decorative-layer"
      className="pointer-events-none select-none absolute -inset-x-6 -bottom-10 -top-24 z-0 overflow-hidden sm:-inset-x-10 lg:-inset-x-28 lg:-bottom-12 lg:-top-28"
    >
      {/* Desktop artwork: both acid-lit chrome film strips visible flanking the open center */}
      <div className="cc-ribbon-enter relative hidden h-full w-full lg:block">
        <Image
          src="/images/hero-film-ribbons.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 1280px) 1360px, 100vw"
          className="object-cover object-[50%_58%] opacity-95 brightness-110 contrast-105"
        />

        {/* One brief luminous light sweep along the visible right illuminated film fold */}
        <svg
          viewBox="0 0 1200 680"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <path
            data-testid="hero-ribbon-light-sweep"
            d="M 760 660 C 865 560, 965 485, 1060 390 C 1118 332, 1158 242, 1196 142"
            stroke="#EEFF9B"
            strokeWidth="3.2"
            strokeLinecap="round"
            className="cc-ribbon-sweep"
          />
        </svg>

        {/* Keep pure black center calm behind headline/clip & fade outer edges cleanly into #09090B */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 34% 48% at 50% 42%, rgba(9, 9, 11, 0.72) 0%, rgba(9, 9, 11, 0.12) 66%, rgba(9, 9, 11, 0) 100%)",
          }}
        />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#070709] via-[#070709]/65 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-transparent" />
        <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#09090B] to-transparent" />
        <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#09090B] to-transparent" />
      </div>

      {/* Mobile artwork (< lg): one luminous film-strip edge curling cleanly behind the portrait clip */}
      <div className="cc-ribbon-enter relative h-full w-full lg:hidden">
        <Image
          src="/images/hero-film-ribbons.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[86%_62%] opacity-85 brightness-110"
        />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#070709] via-[#070709]/70 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#09090B] via-[#09090B]/65 to-transparent" />
        <div className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#09090B]/85 to-transparent" />
      </div>
    </div>
  );
}

export function ClosingRibbonArtwork() {
  return (
    <div
      aria-hidden="true"
      data-testid="closing-ribbon-artwork"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Echo one illuminated chrome film-strip edge behind the right closing still */}
      <Image
        src="/images/hero-film-ribbons.webp"
        alt=""
        fill
        sizes="(min-width: 1024px) 1200px, 100vw"
        className="object-cover object-[92%_65%] opacity-85 brightness-110"
      />
      {/* Left-side readability fade for closing copy & buttons; bottom blend into black footer */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/82 to-transparent lg:via-[#09090B]/70" />
      <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#09090B] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#070709] via-[#070709]/80 to-transparent" />
    </div>
  );
}
