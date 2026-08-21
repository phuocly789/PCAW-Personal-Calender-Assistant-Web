import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "PCAW — Personal Calendar Assistant";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const badgeSvg = `
<svg width="220" height="230" viewBox="0 0 38 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="9" y="0" width="4" height="9" rx="2" fill="#0f3a73" />
  <rect x="23" y="0" width="4" height="9" rx="2" fill="#0f3a73" />
  <rect x="2" y="5" width="34" height="33" rx="8" fill="#ffffff" />
  <rect x="10" y="12" width="5" height="20" rx="2.5" fill="#2a78d6" />
  <circle cx="20.5" cy="18" r="6.5" fill="none" stroke="#2a78d6" stroke-width="4" />
  <line x1="20.5" y1="18" x2="20.5" y2="14.5" stroke="#2a78d6" stroke-width="1.4" stroke-linecap="round" />
  <line x1="20.5" y1="18" x2="23" y2="16" stroke="#2a78d6" stroke-width="1.4" stroke-linecap="round" />
  <circle cx="20.5" cy="18" r="1.4" fill="#1baf7a" />
</svg>
`;
const badgeDataUri = `data:image/svg+xml;base64,${Buffer.from(badgeSvg).toString("base64")}`;

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #184f95 0%, #2a78d6 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={badgeDataUri} width={110} height={116} alt="" />
          <div
            style={{
              display: "flex",
              fontSize: 128,
              fontWeight: 700,
              letterSpacing: -2,
              color: "#ffffff",
            }}
          >
            PCAW
          </div>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 28,
            fontSize: 34,
            color: "rgba(255,255,255,0.85)",
          }}
        >
          Personal Calendar Assistant
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 40,
            fontSize: 26,
            color: "rgba(255,255,255,0.6)",
          }}
        >
          pcaw.lmp.id.vn
        </div>
      </div>
    ),
    { ...size }
  );
}
