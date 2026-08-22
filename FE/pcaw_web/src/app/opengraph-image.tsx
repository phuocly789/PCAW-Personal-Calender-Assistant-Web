import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "PCAW — Personal Calendar Assistant";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Giữ nguyên y hệt paths trong src/components/icons/AppLogo.tsx — đổi ở 1 chỗ
// thì nhớ đổi cả chỗ kia để ảnh preview khớp logo thật trên web.
const logoSvg = `
<svg width="680" height="200" viewBox="0 0 136 40" xmlns="http://www.w3.org/2000/svg">
  <rect x="9" y="0" width="4" height="9" rx="2" fill="#184f95" />
  <rect x="23" y="0" width="4" height="9" rx="2" fill="#184f95" />
  <rect x="2" y="5" width="34" height="33" rx="8" fill="#2a78d6" />
  <rect x="10" y="12" width="5" height="20" rx="2.5" fill="#ffffff" />
  <circle cx="20.5" cy="18" r="6.5" fill="none" stroke="#ffffff" stroke-width="4" />
  <line x1="20.5" y1="18" x2="20.5" y2="14.5" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" />
  <line x1="20.5" y1="18" x2="23" y2="16" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" />
  <circle cx="20.5" cy="18" r="1.4" fill="#1baf7a" />
  <path d="M62 12a10 10 0 1 0 0 16" fill="none" stroke="#0b0b0b" stroke-width="6" stroke-linecap="round" />
  <path d="M70 30 L78 10 L86 30 M73.2 22 H82.8" fill="none" stroke="#0b0b0b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M92 10 L96.5 30 L102 16 L107.5 30 L112 10" fill="none" stroke="#0b0b0b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="122" cy="10" r="3.5" fill="#1baf7a" />
</svg>
`;
const logoDataUri = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString("base64")}`;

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
        <div
          style={{
            display: "flex",
            background: "#ffffff",
            borderRadius: 28,
            padding: "36px 56px",
            boxShadow: "0 16px 48px rgba(0,0,0,0.2)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoDataUri} width={680} height={200} alt="" />
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 40,
            fontSize: 34,
            color: "rgba(255,255,255,0.9)",
          }}
        >
          Personal Calendar Assistant
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 20,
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
