// Leave merchant uploads and supplier photos at their own URLs.
export function previewSource(src: string, size: "card" | "thumb") {
  if (src === "/phone.webp") return "/originals/" + size + src;
  return src.replace(
    /^\/photos\/(T27-\d{3}-[a-z0-9-]+-[01]\.webp)$/,
    "/originals/" + size + "/$1",
  );
}

export function framePhoto([x, y]: number[], scale: number) {
  return `scale(${scale}) translate(${50 - x}%,${50 - y}%)`;
}

export const detailScale = 2.05;

// Detail framing in percentages of the unchanged square source. Several
// designs have their number on the opposite side, even within a color pair.
export function originalFocus(src: string): [number, number] | undefined {
  const match = /^\/photos\/T27-(\d{3})-([a-z0-9-]+)-0\.webp$/.exec(src);
  if (!match) return;
  const id = Number(match[1]),
    color = match[2];
  if (id >= 40) return [50, 38]; // drinkware
  if (id === 37 && color === "black") return [50, 69];
  if (id >= 37) return [50, id === 38 ? 65 : 60]; // key rings
  if (id === 35) return [color === "red" ? 57 : 46, 48];
  if (id >= 34) return [50, id === 34 ? 55 : 48]; // bags
  if (id >= 31) return [color === "orange" || color === "teal" ? 58 : 42, 52]; // caps
  if (id === 3 || id === 9 || id === 14 || id === 29) return [49, 31];
  if (
    (id === 4 && color === "ivory") ||
    id === 8 ||
    id === 12 ||
    id === 18 ||
    (id === 27 && color === "navy")
  )
    return [50, 34];
  if (id === 16 && color === "navy") return [48, 42];
  if (id === 6 || id === 16 || id === 21 || id === 26) return [54, 42];
  if (id === 15 && color === "black") return [36, 38];
  if (id === 17 || id === 19 || id === 30) return [55, 40];
  if (id === 20 || id === 24) return [68, 36];
  if (id === 7) return [64, 38];
  return [59, 34];
}
