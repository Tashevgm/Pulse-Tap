import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "white" }}>
      <svg width="144" height="144" viewBox="0 0 32 32"><path d="M27 16h-4l-3 10-7-20-4 10H5" fill="none" stroke="#07080d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>, size
  );
}
