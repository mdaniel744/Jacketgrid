import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// The source artwork stays untouched in public/photos. WebP derivatives are
// always made from those files, never from an earlier sharpened export.
const sizes = { full: 1440, card: 640, thumb: 224 };
const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"
 Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>
</rdf:RDF></x:xmpmeta>`;

function sample(plane, width, height, x, y) {
  // Keep the two-by-two sample inside the last column and row.
  const left = Math.min(width - 2, Math.floor(x)),
    top = Math.min(height - 2, Math.floor(y));
  const pos = top * width + left;
  const dx = x - left,
    dy = y - top;
  return (
    (1 - dy) * ((1 - dx) * plane[pos] + dx * plane[pos + 1]) +
    dy * ((1 - dx) * plane[pos + width] + dx * plane[pos + width + 1])
  );
}

// Work in luminance so numbers, contrast piping and folds get the same
// treatment regardless of hue. Measure distances in source pixels.
function enhance(rgb, width, height, scale) {
  const count = width * height;
  const light = new Uint8Array(count);
  for (let i = 0, k = 0; i < count; i++, k += 3)
    light[i] = (77 * rgb[k] + 150 * rgb[k + 1] + 29 * rgb[k + 2] + 128) >> 8;
  const r = Math.max(1, Math.round(scale * 0.68));
  const row = r * width;
  for (let y = r; y < height - r; y++)
    for (let x = r; x < width - r; x++) {
      const i = y * width + x,
        mid = light[i];
      const a = light[i - r],
        b = light[i + r],
        c = light[i - row],
        d = light[i + row];
      const lo = Math.min(a, b, c, d),
        hi = Math.max(a, b, c, d);
      if (hi - lo < 5) continue;
      const corners =
        light[i - row - r] +
        light[i - row + r] +
        light[i + row - r] +
        light[i + row + r];
      const blur = (4 * mid + 2 * (a + b + c + d) + corners) / 16;
      // Follow oblique edges to suppress interpolation stair steps without
      // blurring across the edge. Limit smoothing near corners and fine lines.
      const gx = b - a,
        gy = d - c;
      const magnitude = Math.sqrt(gx * gx + gy * gy);
      let smooth = mid;
      if (magnitude > 14) {
        const dx = (gy * r) / magnitude,
          dy = (-gx * r) / magnitude;
        const along =
          (sample(light, width, height, x + dx, y + dy) +
            sample(light, width, height, x - dx, y - dy)) *
          0.5;
        const diff = along - mid;
        smooth += (0.58 * diff) / (1 + (diff / 24) ** 2);
      }
      // Keep the unsharp mask inside the local range to avoid bright halos.
      const edge = (smooth - blur) * 0.85;
      const limit = edge > 0 ? hi - smooth : smooth - lo;
      const gain = Math.max(0, Math.min(14, limit * 0.5));
      const change = Math.round(
        smooth - mid + Math.max(-gain, Math.min(gain, edge)),
      );
      if (!change) continue;
      for (let k = i * 3; k < i * 3 + 3; k++)
        rgb[k] = Math.min(255, Math.max(0, rgb[k] + change));
    }
}

async function renderOriginal(source, output, name) {
  const image = sharp(source);
  const { width, height, channels } = await image.metadata();
  if (!width || !height || channels !== 3)
    throw Error("Unexpected artwork: " + name);
  const targetWidth = Math.max(width, sizes.full);
  const { data: pixels, info } = await image
    .resize(targetWidth, null, { kernel: "cubic" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  enhance(pixels, info.width, info.height, info.width / width);
  const raw = { width: info.width, height: info.height, channels: 3 };
  for (const [kind, size] of Object.entries(sizes)) {
    const target = path.join(output, kind, name);
    const result = await sharp(pixels, { raw })
      .resize(kind === "full" ? targetWidth : size)
      .withXmp(xmp)
      .webp({
        quality: kind === "full" ? 93 : 88,
        effort: 4,
        smartSubsample: true,
      })
      .toFile(target);
    if (
      result.width < size ||
      Math.abs(result.height - (result.width * height) / width) > 1
    )
      throw Error(target);
  }
}

export async function prepareOriginals() {
  const folder = path.resolve("public/photos");
  const output = path.resolve("public/originals");
  const names = (await readdir(folder)).filter((f) =>
    /^T27-\d{3}-[a-z0-9-]+-[01]\.webp$/.test(f),
  );
  names.push("phone.webp"); // No. 27 varsity fit view
  for (const kind of Object.keys(sizes))
    await mkdir(path.join(output, kind), { recursive: true });
  const recipe = await readFile(fileURLToPath(import.meta.url));
  const stamp = path.resolve(".originals-versions.json");
  const previous = JSON.parse(await readFile(stamp, "utf8").catch(() => "{}"));
  const versions = {};
  let changed = 0;
  async function worker() {
    while (names.length) {
      const name = names.pop();
      const source = await readFile(
        path.join(name === "phone.webp" ? "public" : folder, name),
      );
      const hash = createHash("sha256")
        .update(recipe)
        .update(source)
        .digest("hex");
      versions[name] = hash;
      if (
        previous[name] === hash &&
        Object.keys(sizes).every((kind) =>
          existsSync(path.join(output, kind, name)),
        )
      )
        continue;
      await renderOriginal(source, output, name);
      changed++;
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  if (changed) {
    await writeFile(stamp, JSON.stringify(versions));
    console.log("Enhanced " + changed + " JacketGrid Originals views.");
  }
}
