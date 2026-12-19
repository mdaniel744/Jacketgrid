import { readFileSync } from "node:fs";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { directory } from "./db";

const prefix = "/catalog-images/";
const folder = path.join(directory, "catalog-images");
const sourcePattern =
  /^https:\/\/(?:www\.shabaspeed\.com|paywithvisa\.com)\/cdn\/shop\/(?:files|products)\/[\w.-]+\.(?:webp|png|jpe?g)\?v=\d+(?:&width=\d+)?$/i;
const maxBytes = 12 * 1024 * 1024;
const active = new Map<string, Promise<Buffer | null>>();
const retryAfter = new Map<string, number>();
let sources: Map<string, string> | undefined;

// This manifest is local to the server. Neither query parameters nor admin
// product edits can add arbitrary upstream URLs to the image fetcher.
function catalogSources() {
  if (sources) return sources;
  const file = path.join(process.cwd(), "data/sourcing/racing-apparel.json");
  const data: typeof import("../data/sourcing/racing-apparel.json") =
    JSON.parse(readFileSync(file, "utf8"));
  const index = new Map<string, string>();
  for (const row of data.items) {
    if (row.group === "Other jackets" || !/^[SVT]\d{3}$/.test(row.id)) continue;
    row.photos.forEach((url, i) => {
      if (sourcePattern.test(url))
        index.set(row.id + "-" + (i + 1) + ".webp", url);
    });
  }
  sources = index;
  return index;
}

export function catalogPhotoSource(file: string) {
  return catalogSources().get(file);
}

export function validCatalogPhoto(src: string) {
  return (
    src.startsWith(prefix) && catalogSources().has(src.slice(prefix.length))
  );
}

async function download(url: string) {
  const signal = AbortSignal.timeout(5500);
  const result = await fetch(url, {
    signal,
    redirect: "error",
    cache: "no-store",
    headers: { Accept: "image/webp,image/jpeg,image/png" },
  });
  if (
    !result.ok ||
    !result.body ||
    !/^image\/(webp|jpeg|png)(;|$)/i.test(
      result.headers.get("content-type") || "",
    ) ||
    Number(result.headers.get("content-length")) > maxBytes
  ) {
    await result.body?.cancel();
    throw new Error("Unsupported product image");
  }
  const reader = result.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new Error("Product image too large");
    }
    chunks.push(value);
  }
  return sharp(Buffer.concat(chunks), { limitInputPixels: 32_000_000 })
    .autoOrient()
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer();
}

async function populate(url: string, dest: string) {
  const image = await download(url);
  // Never serve an incomplete download, even when a warmer and the app race.
  const tmp = dest + "." + randomUUID() + ".tmp";
  try {
    await mkdir(folder, { recursive: true });
    await writeFile(tmp, image, { flag: "wx" });
    await rename(tmp, dest);
  } catch {
    await unlink(tmp).catch(() => {});
    throw new Error("Could not cache product image");
  }
  return image;
}

export async function catalogPhoto(file: string): Promise<Buffer | null> {
  const url = catalogPhotoSource(file);
  if (!url) return null;
  const dest = path.join(folder, file);
  try {
    return await readFile(dest);
  } catch {
    // A cold cache is expected on first use.
  }
  const pending = active.get(file);
  if (pending) return pending;
  // Uncached requests beyond this limit can use the upstream image directly.
  if (
    process.env.TURN_CATALOG_OFFLINE === "1" ||
    active.size >= 4 ||
    (retryAfter.get(file) || 0) > Date.now()
  )
    return null;
  const task = populate(url, dest)
    .catch(() => {
      retryAfter.set(file, Date.now() + 60_000);
      return null;
    })
    .finally(() => active.delete(file));
  active.set(file, task);
  return task;
}
