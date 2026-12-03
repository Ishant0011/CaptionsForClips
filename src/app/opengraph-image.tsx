import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "ClipCaptions — Add automatic captions to your videos.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#100E13",
          backgroundImage:
            "radial-gradient(circle at 75% 18%, rgba(94, 73, 108, 0.42), transparent 54%)",
          color: "#FEF8E6",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top lockup */}
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "14px",
              border: "3px solid #B69ED8",
              backgroundColor: "#1B1722",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: "8px",
              padding: "10px",
            }}
          >
            <div style={{ display: "flex", gap: "6px" }}>
              <div
                style={{
                  width: "20px",
                  height: "6px",
                  borderRadius: "4px",
                  backgroundColor: "#FEF8E6",
                }}
              />
              <div
                style={{
                  width: "10px",
                  height: "6px",
                  borderRadius: "4px",
                  backgroundColor: "rgba(254,248,230,0.68)",
                }}
              />
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              <div
                style={{
                  width: "18px",
                  height: "6px",
                  borderRadius: "4px",
                  backgroundColor: "#B69ED8",
                }}
              />
              <div
                style={{
                  width: "12px",
                  height: "6px",
                  borderRadius: "4px",
                  backgroundColor: "#FEF8E6",
                }}
              />
            </div>
          </div>
          <div style={{ fontSize: "34px", fontWeight: 700, display: "flex" }}>
            <span>Clip</span>
            <span style={{ color: "#B69ED8" }}>Captions</span>
          </div>
        </div>

        {/* Main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            Add captions that move with every word.
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#C6BDC7",
              maxWidth: "880px",
            }}
          >
            Upload a clip, edit the words and style, and download a captioned
            MP4.
          </div>
        </div>

        {/* Bottom workflow pills */}
        <div style={{ display: "flex", gap: "16px", fontSize: "20px" }}>
          {["1. Upload", "2. Edit & Style", "3. Export MP4 · SRT · Alpha MOV"].map(
            (item) => (
              <div
                key={item}
                style={{
                  borderRadius: "999px",
                  border: "1px solid rgba(182,158,216,0.45)",
                  backgroundColor: "#1B1722",
                  color: "#B69ED8",
                  padding: "10px 22px",
                  fontWeight: 600,
                }}
              >
                {item}
              </div>
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}
