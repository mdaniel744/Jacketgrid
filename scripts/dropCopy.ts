import type { DropRow } from "./drops";
import type { Product } from "../lib/model";
import entries from "../data/sourcing/drop-copy.json";

const notes: Record<string, string[]> = entries;

function titleFor(name: string, row: DropRow) {
  if (name.length <= 55) return name;
  const short = name
    .replaceAll(" and ", " & ")
    .replace(" in ", " · ")
    .replace(" Team ", " ")
    .replace(" Style ", " ")
    .replace("Leather-Look", "Leather Look")
    .replace(" Racing Jacket", " Jacket");
  if (short.length <= 55) return short;
  const compact = row.title
    .replaceAll(" / ", "/")
    .replace("Leather-Look", "Racing")
    .replace("F1 Style", "F1");
  return compact.length <= 55 ? compact : row.theme + " Racing Jacket";
}

// Use one complete editorial sentence and choose a second phrase that fits
// the snippet. Preserve punctuation and never cut through a product name.
function snippet(seo: string, intro: string, row: DropRow) {
  const range = row.sizes[0] + " to " + row.sizes.at(-1);
  const base = seo + ". " + intro;
  if (base.length >= 120 && base.length <= 160) return base;
  const endings = [
    row.chartCm.length
      ? "Check garment measurements for sizes " + range + "."
      : "Explore the design in sizes " + range + ".",
    "See photos and compare sizes " + range + ".",
    "View sizes " + range + ".",
    "See photos.",
  ];
  for (const ending of endings) {
    const text = base + " " + ending;
    if (text.length >= 120 && text.length <= 160) return text;
  }
  return base;
}

function careFor(row: DropRow) {
  if (row.material === "PU leather")
    return "Follow the care label. Wipe the PU surface with a soft damp cloth and let it dry away from direct heat. Keep the iron off the finish.";
  if (row.group === "Racewear")
    return "Check the care label before washing. Turn the shirt inside out and keep direct heat off the graphics.";
  if (row.style === "Leather look")
    return "Check the material and care label before cleaning. Avoid direct heat and test any cleaner on an inconspicuous area first.";
  return "Follow the garment label. Protect patches and stitching from snags and avoid ironing directly over the graphics.";
}

export function dropCopy(
  row: DropRow,
  name: string,
  make: string,
): Pick<
  Product,
  "intro" | "description" | "care" | "meta" | "seo" | "tags" | "focusKeyphrase"
> {
  const copy = notes[row.id];
  if (!copy) throw new Error("Missing editorial copy for " + row.id);
  const [intro, story, detail] = copy;
  const seo = titleFor(name, row);
  const year = row.sourceTitle.match(/\b20\d{2}\b/)?.[0];
  const piece =
    row.group === "Racewear"
      ? row.category === "Polos"
        ? "Racing polo"
        : "Racing T-shirt"
      : "Racing jacket";
  const labels = [
    row.theme,
    make,
    detail,
    piece,
    ...row.tags,
    year,
    row.fit && row.fit + " fit",
    row.group === "Racewear" ? "Team apparel" : "Motorsport apparel",
    row.theme + " " + piece.toLowerCase(),
  ];
  const tags: string[] = [];
  for (const label of labels) {
    if (
      !label ||
      label.length > 64 ||
      label.includes(",") ||
      tags.some((t) => t.toLowerCase() === label.toLowerCase())
    )
      continue;
    tags.push(label);
  }
  return {
    intro,
    description: story,
    care: careFor(row),
    seo,
    meta: snippet(seo, intro, row),
    focusKeyphrase: name,
    tags,
  };
}
