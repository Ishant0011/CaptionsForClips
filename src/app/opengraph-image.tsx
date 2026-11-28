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
          backgroundColor: "#070709",
          backgroundImage:
            "radial-gradient(circle at 80% 15%, rgba(221, 247, 106, 0.16), transparent 52%)",
          color: "#F5F5F3",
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
              border: "3px solid #DDF76A",
              backgroundColor: "#141416",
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
                  backgroundColor: "#F5F5F3",
                }}
              />
              <div
                style={{
                  width: "10px",
                  height: "6px",
                  borderRadius: "4px",
                  backgroundColor: "rgba(245,245,243,0.68)",
                }}
              />
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              <div
                style={{
                  width: "18px",
                  height: "6px",
                  borderRadius: "4px",
                  backgroundColor: "#DDF76A",
                }}
              />
              <div
                style={{
                  width: "12px",
                  height: "6px",
                  borderRadius: "4px",
                  backgroundColor: "#F5F5F3",
                }}
              />
            </div>
          </div>
          <div style={{ fontSize: "34px", fontWeight: 700, display: "flex" }}>
            <span>Clip</span>
            <span style={{ color: "#DDF76A" }}>Captions</span>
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
              color: "#B6B7BE",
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
                  border: "1px solid rgba(221,247,106,0.45)",
                  backgroundColor: "#141416",
                  color: "#DDF76A",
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
