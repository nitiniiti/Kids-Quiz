import { ImageResponse } from "next/og";
import { IconArt } from "@/lib/icon-art";

const ICONS: Record<string, { size: number; maskable: boolean }> = {
  "192": { size: 192, maskable: false },
  "512": { size: 512, maskable: false },
  maskable: { size: 512, maskable: true },
};

export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const spec = ICONS[name.replace(/\.png$/, "")];
  if (!spec) return new Response("Not found", { status: 404 });
  const res = new ImageResponse(<IconArt size={spec.size} maskable={spec.maskable} />, {
    width: spec.size,
    height: spec.size,
  });
  res.headers.set("Cache-Control", "public, max-age=86400");
  return res;
}
