import { categoryCopy, makeCopy, seriesCopy } from "./collectionCopy";
import {
  type Product,
  type Catalog,
  type Category,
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
// The frame, menu, typeahead and listing share one catalog snapshot. Rebuild
// when a new snapshot arrives without retaining earlier requests or stock.
const routeCache = new WeakMap<Catalog, Record<string, Route>>();
export function routes(c: Catalog) {
  const cached = routeCache.get(c);
  if (cached) return cached;
  const all: Record<string, Route> = {};
  // Keep the original catalog order within each group and never mutate the seed.
  const featured = [...c.products].sort(
    (a, b) => featuredRank(a) - featuredRank(b),
  );
  const themes = new Map(c.themes.map((t) => [t.key, t]));
  const departments = new Map(c.categories.map((cat) => [cat.key, dep(cat)]));
  const urls = new Map(c.themes.map((t) => [t.key, resolve(t)]));
  // Index by route once. A vehicle can span several themes (e.g. a cap and a
  // jacket), so a single-theme lookup would silently drop matching pieces.
  const groups = new Map<string, Product[]>();
  function group(path: string, product: Product) {
    const products = groups.get(path);
    if (products) products.push(product);
    else groups.set(path, [product]);
  }
  for (const p of featured) {
    const t = themes.get(p.theme)!;
    const u = urls.get(p.theme)!;
    group(u.series, p);
    group(u.vehicle, p);
    if (isMotor(p)) group(makePath(t), p);
    if (!isSourceTheme(t)) {
      group(u.driver, p);
      group(u.team, p);
    }
  }
  function add(
    path: string,
    name: string,
    intro: string,
    filter?: (p: Product) => boolean,
  ) {
    const products = filter ? featured.filter(filter) : groups.get(path);
    if (products?.length) all[path] = { name, intro, products, path };
  }
  add(
    "/shop",
    "Shop all",
    "Explore racing jackets by make or series, find a matching polo or cap and browse six fictional teams in our Originals collection.",
    () => true,
  );
  for (const [k, v, desc] of [
    [
      "jackets",
      "Racing jackets",
      "Compare trackside jackets by make, racing series and fit. Browse embroidered designs, leather looks and the varsity cuts in our Originals collection.",
    ],
    [
      "apparel",
      "Apparel",
      "Explore team polos, graphic T-shirts and pit crew styles alongside jerseys and warm layers from our Originals collection.",
    ],
    [
      "accessories",
      "Hats & accessories",
      "Pair your jacket with an embroidered racing cap, or find a bag, keyring or tumbler for the trip to the track.",
    ],
  ]) {
    add("/" + k, v, desc, (p) => departments.get(p.category) === k);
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
    "Motorsport jackets",
    "Explore the colors of Formula 1, NASCAR, rally and motorcycle racing. Compare the graphics, fit and size options for each jacket.",
    isMotor,
  );
  for (const t of c.themes) {
    const u = urls.get(t.key)!,
      label = t.series === "Motorcycle" ? "Rider" : "Driver";
    if (isSourceTheme(t)) {
      if (t.key.startsWith("RCJ-") && !all[makePath(t)])
        add(
          makePath(t),
          t.make + " racing jackets",
          makeCopy[t.make] ||
            "Explore the " +
              t.make +
              " collection by design and color. Check the photos, size options and fit notes for each jacket.",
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
            " collection. Compare colors, sizing and the placement of the graphics across the designs.",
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
      );
  }
  for (const [key, name] of Object.entries(c.collections))
    add(
      "/collections/" + key,
      name,
      (
        {
          "new-arrivals":
            "See the latest racing jackets and team shirts alongside the newest Originals. Compare graphic details, colors and available sizes.",
          "best-sellers":
            "Compare the Gravel Line leather jacket with the Banked Oval bomber, or pair a Polar Grid varsity jacket with a cap or weekend bag from our Originals collection.",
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
          : (key === "new-arrivals" && !!p.drop) || p.collections.includes(key),
    );
  // These collections reflect the product source, even on older databases
  // where the merchant has already customized the editable collections.
  add(
    "/collections/racing-arrivals",
    "New racing jackets and shirts",
    "Explore the latest motorsport styles, from McLaren orange and Subaru rally colors to NASCAR graphics. Pair a jacket with a team polo or tee.",
    (p) => !!p.drop,
  );
  add(
    "/collections/team-shirts",
    "Racing team shirts",
    "Compare team polos and T-shirts by season, from the 2023 designs to the 2026 colors. Look for changes in sleeve trim and chest graphics.",
    (p) => !!p.drop && isRacingAccessory(p),
  );
  add(
    "/collections/leather-look",
    "Leather-look car and motorcycle jackets",
    "From color-blocked Ducati designs to pink Ferrari styles, compare the finish, contrasting panels and fit. Check each jacket for material details.",
    (p) => p.collections.includes("leather-look"),
  );
  add(
    originalsPath,
    c.settings.brand + " Originals",
    "Shop the original six fictional teams by jacket style, number or team color. Browse matching apparel and accessories in the same collection.",
    (p) => p.id.startsWith("T27-"),
  );
  add(
    racingAccessoriesPath,
    "Racing accessories",
    "Match a racing jacket with an embroidered cap, a team polo or a graphic T-shirt. Explore crew shirts and vests for another layer.",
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
    "Browse pit crew shirts and vests alongside team polos and T-shirts. Compare collars, sleeve graphics and size options across the collection.",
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
  routeCache.set(c, all);
  return all;
}
export const pageSize = (path: string) =>
  path.startsWith(motorPath) ? 16 : 12;
const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/xxxxl/g, "4xl")
    .replace(/xxxl/g, "3xl")
    .replace(/xxl/g, "2xl")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
function near(a: string, b: string) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  // Only a single insertion, deletion or substitution is allowed. Comparing
  // the common prefix and suffix avoids a distance matrix on each keystroke.
  let i = 0,
    j = 0,
    edited = false;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      if (edited) return false;
      edited = true;
      if (a.length >= b.length) i++;
      if (b.length >= a.length) j++;
    }
  }
  return !edited || (i === a.length && j === b.length);
}
function searchWords(p: Product, t: Theme, cat: Category) {
  // A size or color in a tag cannot qualify a different SKU.
  const variantWords = new Set([
    ...p.colors.flatMap((col) => clean(col).split(" ")),
    ...p.variants.map((v) => clean(v.size)),
  ]);
  const keywords = clean([p.focusKeyphrase, ...(p.tags || [])].join(" "))
    .split(" ")
    .filter((w) => !variantWords.has(w));
  const terms = clean(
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
        ? [
            "motorsport racing",
            p.drop ? p.drop.kind : "car embroidered embroidery",
            clean(t.make).replaceAll(" ", ""),
            clean(t.model).replaceAll(" ", ""),
            t.make === "Volkswagen" ? "vw" : "",
          ].join(" ")
        : p.id.startsWith("T27-")
          ? "turn 27 originals"
          : "",
      p.category === "cap" ? "racing caps hats headwear" : "",
      isRacingAccessory(p) && p.category === "cap" ? "baseball adjustable" : "",
      isRacingAccessory(p) && p.category !== "cap"
        ? p.drop
          ? "team shirts apparel"
          : "pit crew apparel"
        : "",
      t.series,
      cat.name,
      cat.department,
      cat.key,
      p.id,
    ].join(" "),
  );
  return [...new Set(terms.split(" "))];
}
const tokenCache = new WeakMap<Product, string[]>();
export function match(products: Product[], c: Catalog, q: URLSearchParams) {
  // The shop name can prefix any query. Keeping it out of product tokens
  // prevents "jacket" from matching every accessory through "JacketGrid".
  const raw = clean((q.get("q") || "").slice(0, 90))
      .replace(/\bjacket ?grid\b/g, "")
      .trim(),
    terms = [...new Set(raw.split(" ").filter(Boolean))],
    numbers = raw
      ? c.themes.filter(
          (t) =>
            !isSourceTheme(t) &&
            [
              String(t.competitor.number),
              clean(t.competitor.alias),
              clean(t.competitor.name),
              clean(t.make + " " + t.model),
            ].includes(raw),
        )
      : [];
  const themes = new Map(c.themes.map((t) => [t.key, t]));
  const categories = new Map(c.categories.map((cat) => [cat.key, cat]));
  const filters = new Map<string, Set<string>>();
  for (const [k, values] of q) {
    if (k === "tag" || k === "q") continue;
    const selected = filters.get(k) || new Set<string>();
    for (const value of values.split(",")) if (value) selected.add(value);
    if (selected.size) filters.set(k, selected);
  }
  const ok = (k: string, val: string) =>
    !filters.has(k) || filters.get(k)!.has(val);
  const tags = new Set(q.getAll("tag").map((tag) => tag.toLowerCase()));
  const stock = q.get("stock"),
    arrival = q.has("arrival"),
    requiresStock =
      !!raw ||
      ["stock", "color", "size", "min", "max", "arrival"].some((k) => q.has(k)),
    min = q.has("min") ? Math.round(Number(q.get("min")) * 100) : 0,
    max = q.has("max") ? Math.round(Number(q.get("max")) * 100) : Infinity;
  const check = (t: Theme, p: Product) =>
    (!tags.size || p.tags?.some((v) => tags.has(v.toLowerCase()))) &&
    ok("make", t.make) &&
    ok("team", isSourceTheme(t) ? "" : t.team) &&
    ok("driver", t.competitor.name) &&
    ok("series", t.series) &&
    ok("vehicle", t.make + " " + t.model) &&
    ok("category", p.category) &&
    ok("material", p.material) &&
    ok("fit", p.fit || "") &&
    (!q.has("custom") || p.personalizable) &&
    (!arrival || Number(q.get("arrival")) >= 4);
  function find(fuzzy: boolean) {
    return products.flatMap((p) => {
      const t = themes.get(p.theme)!;
      if (!check(t, p) || (numbers.length && !numbers.includes(t))) return [];
      const matches = (word: string, value: string) =>
        word === value ||
        (word.length >= 3 && value.startsWith(word)) ||
        (fuzzy && near(word, value));
      let remaining: string[] = [];
      if (raw && !numbers.length) {
        const words =
          tokenCache.get(p) ?? searchWords(p, t, categories.get(p.category)!);
        tokenCache.set(p, words);
        remaining = terms.filter(
          (word) => !words.some((value) => matches(word, value)),
        );
      }
      const vs = p.variants.filter((v) => {
        if (stock === "out" && v.stock !== 0) return false;
        if (stock !== "out" && requiresStock && !v.stock) return false;
        return (
          (ok("color", v.color) ||
            v.color
              .split(" & ")
              .some(
                (x) => ok("color", x) || ok("color", x.split(" ").at(-1)!),
              )) &&
          ok("size", v.size) &&
          v.priceCents <= max &&
          v.priceCents >= min &&
          (!remaining.length ||
            clean(v.sku) === raw ||
            remaining.every(
              (word) =>
                matches(word, clean(v.size)) ||
                clean(v.color)
                  .split(" ")
                  .some((value) => matches(word, value)),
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
        Number(!a.v.stock) - Number(!b.v.stock) ||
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
