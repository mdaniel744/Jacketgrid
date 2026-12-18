import { categoryCopy, makeCopy, seriesCopy } from "./collectionCopy";
import {
  type Product,
  type Catalog,
  type Theme,
  isMotor,
  isRacingAccessory,
  isSourceTheme,
  makePath,
  motorPath,
  originalsPath,
  pitCrewPath,
  racingCapsPath,
  racingAccessoriesPath,
  slug,
  categoryUrl,
  resolve,
  dep,
  money,
} from "./model";
export type Route = {
  name: string;
  intro: string;
  products: Product[];
  path: string;
};
function featuredRank(p: Product) {
  return isMotor(p) ? 0 : isRacingAccessory(p) ? 1 : 2;
}
export function routes(c: Catalog) {
  const all: Record<string, Route> = {};
  // Keep the original catalog order within each group and never mutate the seed.
  const featured = [...c.products].sort(
    (a, b) => featuredRank(a) - featuredRank(b),
  );
  const themes = new Map(c.themes.map((t) => [t.key, t]));
  function add(
    path: string,
    name: string,
    intro: string,
    filter: (p: Product) => boolean,
  ) {
    const products = featured.filter(filter);
    if (products.length) all[path] = { name, intro, products, path };
  }
  add(
    "/shop",
    "Shop all",
    "Start with embroidered car racing jackets, then browse caps, pit crew apparel and Turn 27 Originals.",
    () => true,
  );
  for (const [k, v, desc] of [
    [
      "jackets",
      "Racing jackets",
      "Find an embroidered jacket by car make or explore the leather, varsity and vintage cuts in Turn 27 Originals.",
    ],
    [
      "apparel",
      "Apparel",
      "Browse pit crew styles alongside jerseys, tees and warm layers from Turn 27 Originals.",
    ],
    [
      "accessories",
      "Hats & accessories",
      "Pair your jacket with an embroidered racing cap, or find a bag, keyring or tumbler for the trip to the track.",
    ],
  ]) {
    add("/" + k, v, desc, (p) =>
      c.categories.some((x) => dep(x) === k && x.key === p.category),
    );
  }
  c.categories.forEach((x) =>
    add(
      categoryUrl(x),
      x.name,
      categoryCopy[x.key] || x.department,
      (p) => p.category === x.key,
    ),
  );
  add(
    motorPath,
    "Car racing jackets",
    "Explore embroidered jackets by make, from Corvette crossed flags to rally blues and single-seater liveries. Independent reproductions for everyday wear. Prices vary by size.",
    isMotor,
  );
  for (const t of c.themes) {
    const u = resolve(t),
      f = (p: Product) => p.theme === t.key,
      label = t.series === "Motorcycle" ? "Rider" : "Driver";
    if (isSourceTheme(t)) {
      if (t.key.startsWith("RCJ-") && !all[makePath(t)])
        add(
          makePath(t),
          t.make + " racing jackets",
          makeCopy[t.make] ||
            "Explore the " +
              t.make +
              " collection by design and color. Compare both sides and preview your own embroidery.",
          (p) => isMotor(p) && themes.get(p.theme)?.make === t.make,
        );
      // A model can appear on both a jacket and a cap. Give them one landing
      // page without manufacturing a driver or overwriting the jacket route.
      if (!all[u.vehicle])
        add(
          u.vehicle,
          t.make + " " + t.model,
          "Browse the " +
            t.make +
            " " +
            t.model +
            " designs and compare colors, fit and embroidered details.",
          (p) => {
            const theme = themes.get(p.theme);
            return (
              !!theme &&
              isSourceTheme(theme) &&
              resolve(theme).vehicle === u.vehicle
            );
          },
        );
    } else {
      add(
        u.team,
        t.team,
        "No. " +
          t.competitor.number +
          " • " +
          t.series +
          " • " +
          t.competitor.name +
          ". Look for " +
          t.motif +
          " across this team’s collection.",
        f,
      );
      add(
        u.driver,
        t.competitor.name,
        label +
          " No. " +
          t.competitor.number +
          " for " +
          t.team +
          ". Discover pieces inspired by the " +
          t.make +
          " " +
          t.model +
          ".",
        f,
      );
      add(
        u.vehicle,
        t.make + " " + t.model,
        t.series +
          " • Shop the colors of " +
          t.team +
          " and " +
          t.competitor.name +
          "’s No. " +
          t.competitor.number +
          ".",
        f,
      );
    }
    if (!all[u.series] && u.series !== racingAccessoriesPath)
      add(
        u.series,
        t.series,
        seriesCopy[t.series] ||
          "Browse jackets and other designs inspired by " +
            t.series.toLowerCase() +
            ".",
        (p) => themes.get(p.theme)?.series === t.series,
      );
  }
  for (const [key, name] of Object.entries(c.collections))
    add(
      "/collections/" + key,
      name,
      (
        {
          "new-arrivals":
            "Compare the latest Turn 27 Originals, from the Rosso 27 leather racing jacket and No. 27 varsity jacket to the North Arrow jersey and GT9 polo.",
          "best-sellers":
            "Compare the Gravel Line leather jacket with the Banked Oval bomber, or pair a Polar Grid varsity jacket with a cap or weekend bag from Turn 27 Originals.",
          "limited-editions":
            "See the Midnight GT leather jacket, Night Shift varsity and Coastal Circuit vintage jacket alongside the Relay 92 jersey and five panel cap.",
          gifts:
            "For the fan who never misses a start. Pick a number or choose a one-size accessory.",
          sale: "Compare sale prices across selected racing jackets and apparel. Choose a color and size to check the price. Discount codes exclude sale items.",
        } as Record<string, string>
      )[key] ||
        "Explore " +
          name +
          " by color, size and style. Select a design for garment details and available options.",
      (p) =>
        key === "sale"
          ? p.variants.some((v) => v.compareAtCents)
          : p.collections.includes(key),
    );
  // These collections reflect the product source, even on older databases
  // where the merchant has already customized the editable collections.
  add(
    originalsPath,
    "Turn 27 Originals",
    "Shop the original six fictional teams by jacket style, number or team color. Browse matching apparel and accessories in the same collection.",
    (p) => p.id.startsWith("T27-"),
  );
  add(
    racingAccessoriesPath,
    "Racing accessories",
    "Browse embroidered hats and pit crew styles to wear with a racing jacket.",
    isRacingAccessory,
  );
  add(
    racingCapsPath,
    "Racing caps",
    "Browse adjustable baseball caps by car make. Zoom in to compare the embroidered crests and the shape of each peak.",
    (p) => isRacingAccessory(p) && p.category === "cap",
  );
  add(
    pitCrewPath,
    "Pit crew apparel",
    "Shop racing shirts and vests with pit crew graphics. Compare colors, construction and available sizes.",
    (p) => isRacingAccessory(p) && p.category !== "cap",
  );
  add(
    "/personalize",
    "Personalize",
    "Add a name or initials for " +
      money(c.settings.embroidery, c.settings) +
      " per piece. Choose up to 12 characters, a placement and thread color on the product page.",
    (p) => p.personalizable,
  );
  return all;
}
export const pageSize = (path: string) =>
  path.startsWith(motorPath) ? 16 : 12;
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/xxxl/g, "3xl")
    .replace(/xxl/g, "2xl")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function near(a: string, b: string) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const x of a) {
    let d = row[0]++;
    for (let i = 1; i <= b.length; i++) {
      let v = row[i];
      row[i] = Math.min(row[i] + 1, row[i - 1] + 1, d + Number(x !== b[i - 1]));
      d = v;
    }
  }
  return row[b.length] <= 1;
}
export function match(products: Product[], c: Catalog, q: URLSearchParams) {
  const raw = clean((q.get("q") || "").slice(0, 90)),
    terms = raw.split(" ").filter(Boolean),
    numbers = c.themes.filter(
      (t) =>
        !isSourceTheme(t) &&
        [
          String(t.competitor.number),
          clean(t.competitor.alias),
          clean(t.competitor.name),
          clean(t.make + " " + t.model),
        ].includes(raw),
    );
  const values = (k: string) =>
    q
      .getAll(k)
      .flatMap((x) => x.split(","))
      .filter(Boolean);
  const ok = (k: string, val: string) =>
    !values(k).length || values(k).includes(val);
  const check = (t: Theme, p: Product) =>
    (!q.has("tag") ||
      q
        .getAll("tag")
        .some((tag) =>
          p.tags?.some((v) => v.toLowerCase() === tag.toLowerCase()),
        )) &&
    ok("make", t.make) &&
    ok("team", isSourceTheme(t) ? "" : t.team) &&
    ok("driver", t.competitor.name) &&
    ok("series", t.series) &&
    ok("vehicle", t.make + " " + t.model) &&
    ok("category", p.category) &&
    ok("material", p.material) &&
    ok("fit", p.fit || "") &&
    (!q.has("custom") || p.personalizable) &&
    (!q.has("arrival") || Number(q.get("arrival")) >= 4);
  function find(fuzzy: boolean) {
    return products.flatMap((p) => {
      const t = c.themes.find((t) => t.key === p.theme)!,
        cat = c.categories.find((x) => x.key === p.category)!;
      if (!check(t, p) || (numbers.length && !numbers.includes(t))) return [];
      // Color and size terms must match the same SKU, even if the product has
      // a tag like "Pink sleeves" and another color is listed first.
      const variantWords = new Set([
        ...p.colors.flatMap((col) => clean(col).split(" ")),
        ...p.variants.map((v) => clean(v.size)),
      ]);
      const keywords = clean([p.focusKeyphrase, ...(p.tags || [])].join(" "))
        .split(" ")
        .filter((w) => !variantWords.has(w));
      const words = clean(
        [
          p.name,
          ...keywords,
          p.material,
          p.fit,
          p.format,
          t.team,
          t.make,
          t.model,
          t.competitor.name,
          t.competitor.alias,
          isSourceTheme(t) ? "" : t.competitor.number,
          isSourceTheme(t)
            ? "motorsport car racing embroidered embroidery " +
              clean(t.model).replaceAll(" ", "") +
              (t.make === "Volkswagen" ? " vw" : "")
            : p.id.startsWith("T27-")
              ? "turn 27 originals"
              : "",
          p.category === "cap" ? "racing caps hats headwear" : "",
          isRacingAccessory(p) && p.category === "cap"
            ? "baseball adjustable"
            : "",
          isRacingAccessory(p) && p.category !== "cap"
            ? "pit crew apparel"
            : "",
          t.series,
          cat.name,
          cat.department,
          cat.key,
          p.id,
        ].join(" "),
      ).split(" ");
      const vs = p.variants.filter((v) => {
        const tokens = [...words, ...clean(v.color).split(" "), clean(v.size)];
        return (
          (ok("color", v.color) ||
            v.color
              .split(" & ")
              .some(
                (x) => ok("color", x) || ok("color", x.split(" ").at(-1)!),
              )) &&
          ok("size", v.size) &&
          (!q.has("max") ||
            v.priceCents <= Math.round(Number(q.get("max")) * 100)) &&
          (!q.has("min") ||
            v.priceCents >= Math.round(Number(q.get("min")) * 100)) &&
          (q.get("stock") === "out"
            ? v.stock === 0
            : (!raw &&
                !["stock", "color", "size", "min", "max", "arrival"].some((k) =>
                  q.has(k),
                )) ||
              v.stock > 0) &&
          (!raw ||
            numbers.length ||
            clean(v.sku) === raw ||
            terms.every((w) =>
              tokens.some(
                (x) =>
                  x === w ||
                  (w.length >= 3 && x.startsWith(w)) ||
                  (fuzzy && near(w, x)),
              ),
            ))
        );
      });
      if (!vs.length) return [];
      const v = vs.find((v) => v.stock) || vs[0];
      return [
        {
          p,
          v,
          size:
            q.has("size") || terms.some((x) => clean(v.size) === x)
              ? v.size
              : "",
        },
      ];
    });
  }
  let rows = find(false),
    approx = false;
  if (!rows.length && raw) {
    rows = find(true);
    approx = rows.length > 0;
  }
  const sort = q.get("sort");
  if (!sort && raw) {
    const relevance = (p: Product) => {
      if (clean(p.name) === raw || clean(p.focusKeyphrase || "") === raw)
        return 0;
      if (p.tags?.some((t) => clean(t) === raw)) return 1;
      return 2;
    };
    rows.sort(
      (a, b) =>
        relevance(a.p) - relevance(b.p) ||
        featuredRank(a.p) - featuredRank(b.p),
    );
  }
  if (sort === "low" || sort === "high")
    rows.sort(
      (a, b) => (sort === "low" ? 1 : -1) * (a.v.priceCents - b.v.priceCents),
    );
  if (sort === "name") rows.sort((a, b) => a.p.name.localeCompare(b.p.name));
  if (sort === "new")
    rows.sort(
      (a, b) =>
        Number(b.p.collections.includes("new-arrivals")) -
        Number(a.p.collections.includes("new-arrivals")),
    );
  return { rows, approx };
}
