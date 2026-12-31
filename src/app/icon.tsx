import { ImageResponse } from "next/og";
import { IconArt } from "@/lib/icon-art";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

// Browser tab icon.
export default function Icon() {
  return new ImageResponse(<IconArt size={64} />, size);
}
