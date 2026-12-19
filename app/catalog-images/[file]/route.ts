import { catalogPhoto, catalogPhotoSource } from "../../../lib/catalogPhotos";

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ file: string }> },
) {
  const { file } = await ctx.params;
  const source = catalogPhotoSource(file);
  if (!source) return new Response(null, { status: 404 });
  const image = await catalogPhoto(file);
  if (image)
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  if (process.env.TURN_CATALOG_OFFLINE === "1")
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  return new Response(null, {
    status: 307,
    headers: {
      Location: source,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
