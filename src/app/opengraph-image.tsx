import { ImageResponse } from "next/og";
import { ClipCaptionsMark } from "@/components/ClipCaptionsLogo";
import { HOMEPAGE_HEADLINE, HOMEPAGE_SUBHEADLINE, SITE_NAME } from "@/lib/site";

export const runtime = "edge";
export const alt = `${SITE_NAME} — ${HOMEPAGE_HEADLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const palette = {
  canvas: "#100D15",
  light: "#382C46",
  ivory: "#FAF4E4",
  muted: "#CAC4CD",
};

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: palette.canvas,
        backgroundImage: `radial-gradient(circle at 74% 30%, ${palette.light}, transparent 62%)`,
        color: palette.ivory,
        padding: "72px",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 38, fontWeight: 700 }}>
        <ClipCaptionsMark size={56} />
        {SITE_NAME}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 108 }}>
        <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: "-0.045em", lineHeight: 1.05 }}>
          {HOMEPAGE_HEADLINE}
        </div>
        <div style={{ fontSize: 29, color: palette.muted, maxWidth: 770, lineHeight: 1.45 }}>
          {HOMEPAGE_SUBHEADLINE}
        </div>
      </div>
    </div>,
    size,
  );
}
