import { get, run, save, json, readProduct } from "../lib/db";
import type { Product } from "../lib/model";
import racing from "../data/seo-racing.json";
import jackets from "../data/seo-original-jackets.json";
import gear from "../data/seo-original-gear.json";
import shotDescriptions from "../data/seo-views.json";

type Copy = Pick<Product, "seo" | "meta" | "intro" | "description" | "tags">;
const copy: Record<string, Copy> = { ...racing, ...jackets, ...gear };
const notes: Record<string, string> = shotDescriptions;
const focus: Record<string, string> = {
  "001": "Rosso 27 leather racing jacket",
  "002": "Gravel Line goatskin rally jacket",
  "003": "Midnight GT leather racing jacket",
  "004": "North Arrow flight bomber jacket",
  "005": "Banked Oval racing bomber jacket",
  "006": "Breakwater GP bomber jacket",
  "007": "No. 27 hooded varsity jacket",
  "008": "Polar Grid hooded varsity jacket",
  "009": "Night Shift hooded varsity jacket",
  "010": "Speedway 51 vintage racing jacket",
  "011": "Forest Stage vintage rally jacket",
  "012": "Coastal Circuit vintage racing jacket",
  "013": "Ridgeline rally windbreaker",
  "014": "After Hours racing windbreaker",
  "015": "Turn Four racing windbreaker",
  "016": "Harbor GP pit crew jacket",
  "017": "Ember Works garage jacket",
  "018": "North Arrow pit crew jacket",
  "019": "Ember 27 racing hoodie",
  "020": "Last Lap racing hoodie",
  "021": "Blue Hour racing hoodie",
  "022": "North Arrow No. 8 racing jersey",
  "023": "Stage 16 rally jersey",
  "024": "Relay 92 long sleeve racing jersey",
  "025": "Oval Club racing graphic tee",
  "026": "Coastline 63 box tee",
  "027": "True North pocket tee",
  "028": "Pinecrest rally polo shirt",
  "029": "GT9 touring polo shirt",
  "030": "Ember paddock polo shirt",
  "031": "Coastline racing cap",
  "032": "Night Relay five panel racing cap",
  "033": "Switchback rally cap",
  "034": "Speedway weekend duffel bag",
  "035": "Ember Grid crossbody bag",
  "036": "North Arrow daypack",
  "037": "GT9 stripe racing keyring",
  "038": "Arrow Eight enamel keyring",
  "039": "Checkered loop keyring",
  "040": "Coastline travel tumbler",
  "041": "Forest Stage travel tumbler",
  "042": "Ember 27 racing tumbler",
};
function label(p: Product, i: number, oldAlt: string) {
  if (p.id.startsWith("RCA-"))
    return oldAlt.split(" · ")[2]?.trim() || "View " + (i + 1);
  if (p.id === "T27-042" && i === 1) return "Side";
  return ["Front", "Back", "Detail", "Fit"][i] || "View " + (i + 1);
}
const sentence = (value: string) =>
  value[0].toUpperCase() + value.slice(1).replace(/[.]+$/, "") + ".";
function enrichProduct(p: Product) {
  const editorial = copy[p.id];
  if (!editorial) throw new Error("Missing copy for " + p.id);
  const next: Product = {
    ...p,
    ...editorial,
    media: {},
    focusKeyphrase:
      focus[p.id.slice(4)] ||
      p.name
        .replace(" Style ", " ")
        .replace("Racing Jacket", "racing jacket")
        .replace("Racing Cap", "racing cap")
        .replace("Racing Vest", "racing vest")
        .replace("Pit Crew Shirt", "pit crew shirt"),
  };
  for (const [color, shots] of Object.entries(p.media)) {
    next.media[color] = shots.map((shot, i) => {
      const note = notes[shot.src];
      if (!note) throw new Error("Missing image review for " + shot.src);
      const view = label(p, i, shot.alt);
      const crop = i > 0 && shot.src === shots[0].src;
      const caption = crop
        ? "Enlarged front detail. " + sentence(note)
        : sentence(note);
      const title = [p.name, color, view].join(" · ");
      return {
        src: shot.src,
        title,
        view,
        alt: title + " · " + note,
        description: caption,
      };
    });
  }
  return next;
}

// Compare against the previous built-in copy field by field. A stock edit,
// rename, custom upload or merchant-written caption must survive an upgrade.
export function saveWithSeo(p: Product, source: string, previous?: Product) {
  const old = get<{ data: string }>(
    "SELECT data FROM products WHERE id=?",
    p.id,
  );
  const next = enrichProduct(p);
  if (!old) {
    save(next, source);
    return;
  }
  const record = readProduct(old.data);
  if (
    !record.unverified ||
    record.name !== p.name ||
    record.theme !== p.theme ||
    record.category !== p.category
  )
    return;
  for (const key of ["seo", "meta", "intro", "description", "care"] as const)
    if (record[key] === p[key] || (previous && record[key] === previous[key]))
      record[key] = next[key];
  record.tags ??= next.tags;
  record.focusKeyphrase ??= next.focusKeyphrase;
  for (const [color, shots] of Object.entries(record.media)) {
    shots.forEach((shot, i) => {
      const legacy = p.media[color]?.[i],
        edited = next.media[color]?.[i];
      if (!legacy || !edited || legacy.src !== shot.src) return;
      if (
        shot.alt === legacy.alt ||
        shot.alt === previous?.media[color]?.[i]?.alt
      )
        shot.alt = edited.alt;
      shot.title ??= edited.title;
      shot.description ??= edited.description;
      shot.view ??= edited.view;
    });
  }
  run("UPDATE products SET data=? WHERE id=?", json(record), record.id);
}
