import { directory } from "../../../lib/db";
import fs from "node:fs";
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ name: string }> },
) {
  const { name } = await ctx.params;
  if (!/^[\w-]{24}\.webp$/.test(name) || !fs.existsSync(directory + "/" + name))
    return new Response(null, { status: 404 });
  return new Response(fs.readFileSync(directory + "/" + name), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public,max-age=31536000,immutable",
    },
  });
}
