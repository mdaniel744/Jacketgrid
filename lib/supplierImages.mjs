import sharp from "sharp";

// Keep the original photo intact. Interpolate small supplier images at the
// card's 2x display width without cropping, changing aspect or drawing details.
export async function displayPhoto(bytes) {
  const image = sharp(bytes);
  const { width, height } = await image.metadata();
  if (Math.min(width, height) >= 500) return bytes;
  const size = width <= height ? { width: 640 } : { height: 640 };
  return image
    .resize({ ...size, kernel: "cubic" })
    .sharpen({ sigma: 0.8, m1: 0.35, m2: 0.65 })
    .webp({ quality: 93 })
    .toBuffer();
}
