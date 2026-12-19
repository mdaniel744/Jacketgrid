import inventory from "../data/sourcing/racing-apparel.json";
import views from "../data/sourcing/views.json";
import { doc, get, put, run, save } from "../lib/db";
import {
  slug,
  type Product,
  type Category,
  type Theme,
  type Shot,
} from "../lib/model";
import { dropCopy } from "./dropCopy";

export type DropRow = (typeof inventory.items)[number];
const galleries: Record<string, string[]> = views;
const normalizedSize = (s: string) =>
  s.replace("XXXL", "3XL").replace("XXL", "2XL");
// 17 December 2026 ECB reference rate, USD per EUR. Only the initial USD
// price uses this snapshot. Reseeding never changes a merchant's edited prices.
const eurToUSD = 1.0711;
const groups: Record<string, string> = {
  "Formula 1 style": "Formula 1",
  "Auto racing": "Auto Racing",
  NASCAR: "NASCAR",
  Rally: "Rally",
  Motorcycle: "Motorcycle",
  "Racing fashion": "Racing Fashion",
  Polos: "Team Apparel",
  "T-shirts": "Team Apparel",
};
const styles: Record<string, [string, string]> = {
  "racing-style": ["Vintage racing jackets", "vintage-team-jackets"],
  "stock-car": ["NASCAR style jackets", "nascar-style-jackets"],
  moto: ["Motorcycle style jackets", "motorcycle-style-jackets"],
  "leather-look": [
    "Leather-look racing jackets",
    "leather-look-racing-jackets",
  ],
  "race-polo": ["Racing polos", "racing-polos"],
  "race-tee": ["Team T-shirts", "team-t-shirts"],
};
function category(row: DropRow) {
  if (row.category === "Polos") return "race-polo";
  if (row.category === "T-shirts") return "race-tee";
  if (row.category === "Motorcycle") return "moto";
  if (row.category === "NASCAR") return "stock-car";
  return row.style === "Leather look" ? "leather-look" : "racing-style";
}
function themeFor(row: DropRow, id: string): Theme {
  const series = groups[row.category];
  const make = /Mercedes/.test(row.theme)
    ? "Mercedes-Benz"
    : /Kawasaki/.test(row.theme)
      ? "Kawasaki"
      : /Red Bull/.test(row.theme)
        ? "Red Bull"
        : /Racing Bulls|Cash App RB/.test(row.theme)
          ? "Racing Bulls"
          : /Sauber/.test(row.theme) && !row.theme.startsWith("BMW")
            ? "Sauber"
            : row.theme.match(
                /^(Ferrari|Porsche|BMW|Lamborghini|McLaren|Toyota|Ford|Subaru|Honda|Holden|Harley-Davidson|Williams|Supreme|Budweiser)\b/,
              )?.[1] ||
              (series === "NASCAR"
                ? "Stock car"
                : series === "Racing Fashion"
                  ? "Streetwear"
                  : row.theme);
  const model =
    row.group === "Racewear"
      ? [
          (row.title.match(/\b20\d\d\b/) || [])[0],
          row.category === "Polos" ? "Team polo" : "Team tee",
        ]
          .filter(Boolean)
          .join(" ")
      : row.theme === make
        ? row.style === "Leather look"
          ? "Leather look"
          : series
        : row.theme
            .replace(make, "")
            .replace(/^[ ×·]+/, "")
            .trim() || series;
  return {
    key: id,
    make,
    model,
    series,
    team: row.theme,
    competitor: { name: "", alias: "", number: 0 },
    motif: row.style,
  };
}
function productName(r: DropRow) {
  if (r.id === "V007") return "Honda Vintage Racing Jacket";
  if (r.id === "T012") return "McLaren 2026 Racing Polo";
  return r.title
    .replace("Ferrari · Marlboro", "Ferrari Marlboro")
    .replace("World Rally Rally", "World Rally")
    .replace("Team 2024 Team", "2024 Team")
    .replace("Team 2025 Team", "2025 Team")
    .replace(" · ", " in ")
    .replaceAll(" / ", " and ");
}
function photos(
  r: DropRow,
  color: string,
  name: string,
  dual: boolean,
): Shot[] {
  // The supplier mixes front and back views in different orders across seasons.
  const paired = [
    [1, 2],
    [3, 4],
  ];
  const reversed = [
    [1, 4],
    [2, 3],
  ];
  const byColor: Record<string, number[][]> = {
    T006: paired,
    T007: reversed,
    T008: reversed,
    T010: reversed,
    T011: paired,
  };
  const selected = byColor[r.id]?.[r.colors.indexOf(color)];
  const labels =
    galleries[r.id]?.length === r.photos.length ? galleries[r.id] : [];
  return r.photos.flatMap((_, idx) => {
    const n = idx + 1;
    if (selected && !selected.includes(n)) return [];
    const label = selected
      ? selected[0] === n
        ? "Front"
        : "Back"
      : labels[idx] || "";
    const view =
      selected || (label && labels.filter((v) => v === label).length === 1)
        ? label
        : (label || "View") + " " + n;
    const title = name + (dual ? " · " + color : "");
    const position = selected ? selected.indexOf(n) + 1 : n;
    const total = selected?.length ?? r.photos.length;
    const pose =
      label === "On body"
        ? "worn by a model"
        : label
          ? label.toLowerCase() + " view"
          : "design photo";
    return [
      {
        src: "/catalog-images/" + r.id + "-" + n + ".webp",
        view,
        title: title + " | " + view,
        alt: title + ", " + pose + " " + position,
        description:
          title +
          " • " +
          pose +
          " " +
          position +
          " of " +
          total +
          " in the " +
          r.category +
          " range.",
      },
    ];
  });
}

function rank(row: DropRow) {
  const order = inventory.selected.indexOf(row.id);
  return order === -1
    ? 100 + row.collectionPosition + (row.sourceStatus === "Sold out" ? 200 : 0)
    : order;
}
// Same starting local inventory as the original motorsport catalog.
const openingStock = 5;
const checkoutMigration = "racing-arrivals-checkout-v1";

function upgradeArrivals() {
  if (doc("migrations", checkoutMigration, false)) return;
  // Only the old inquiry-only imports had zero in every size at creation.
  // Preserve merchant edits, changed sourcing, archived products and sales.
  run(
    `UPDATE variants SET stock = ?
     WHERE stock = 0 AND product IN (
       SELECT p.id FROM products p
       WHERE p.id GLOB 'RC[JA]-D-*' AND p.status = 'published'
         AND p.source LIKE 'Research %'
         AND json_type(p.data, '$.drop') = 'object'
         AND json_type(p.data, '$.demo') = 'true'
         AND NOT EXISTS (SELECT 1 FROM ledger WHERE type = 'admin' AND ref = p.id)
         AND NOT EXISTS (SELECT 1 FROM variants v WHERE v.product = p.id AND v.stock > 0)
     )
     AND NOT EXISTS (SELECT 1 FROM ledger WHERE type = 'stock' AND ref = variants.sku)`,
    openingStock,
  );
  run(
    `UPDATE products
     SET data = json_remove(json_set(data, '$.unverified', data -> '$.demo'), '$.demo')
     WHERE id GLOB 'RC[JA]-D-*' AND json_type(data, '$.drop') = 'object'
       AND json_type(data, '$.demo') IN ('true','false')
       AND json_type(data, '$.unverified') IS NULL`,
  );
  put("migrations", checkoutMigration, true);
}

export function seedDrops() {
  upgradeArrivals();
  const candidates = inventory.items.filter(
    (row) => row.group !== "Other jackets",
  );
  // A second listing is a reference, not another set of sizes or inventory.
  const primaries = candidates
    .filter(
      (row) =>
        !(
          row.source === "Paywithvisa" &&
          row.reviewAgainst.some((x) => x.type === "Similar design")
        ),
    )
    .sort((a, b) => rank(a) - rank(b));
  const universe = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
  for (const [key, [name, path]] of Object.entries(styles)) {
    const shirts = key.startsWith("race-");
    const sizes = new Set(
      primaries
        .filter((p) => category(p) === key)
        .flatMap((p) => p.sizes.map(normalizedSize)),
    );
    const cat: Category = {
      key,
      name,
      department: shirts ? "Racing apparel" : "Racing jackets",
      slug: path,
      type: shirts ? "apparel" : "jacket",
      sizes: universe.filter((x) => sizes.has(x)),
      closure: "",
    };
    put("category", key, cat, true);
  }
  for (const row of primaries) {
    const shirt = row.group === "Racewear",
      id = (shirt ? "RCA-D-" : "RCJ-D-") + row.id;
    if (get("select id from products where id=?", id)) continue;
    const related = row.reviewAgainst
      .filter((r) => r.type === "Similar design")
      .map((ref) => candidates.find((x) => x.id === ref.id)!);
    const theme = themeFor(row, id);
    const name = productName(row);
    const priceCents = Math.round(
      100 * (row.currency === "EUR" ? eurToUSD : 1) * row.price,
    );
    const dual = shirt && row.colors.length === 2;
    const colors = dual
      ? row.colors
      : [
          row.colors
            .map((x) =>
              x
                .replace("Black Red", "Black & Red")
                .replace("White Blue", "White & Blue"),
            )
            .join(" & ") || "As shown",
        ];
    const variants = colors.flatMap((color) =>
      row.sizes.map(normalizedSize).map((size) => ({
        sku: [id, slug(color), size].join("-").toUpperCase(),
        color,
        size,
        stock: openingStock,
        priceCents,
        compareAtCents: null,
      })),
    );
    const p: Product = {
      id,
      slug: slug(name),
      name,
      theme: theme.key,
      category: category(row),
      material: row.material || "Not specified",
      ...(row.fit
        ? { fit: row.fit.charAt(0).toUpperCase() + row.fit.slice(1) }
        : {}),
      format: row.style,
      colors,
      personalizable: false,
      variants,
      chart: [],
      pockets: "",
      media: Object.fromEntries(
        colors.map((color) => [color, photos(row, color, name, dual)]),
      ),
      status: "published",
      unverified: true,
      drop: {
        kind: row.category,
        seller: row.source,
        refs: [row, ...related].map((x) => x.id),
        measurements: row.chartCm.map((x) => ({
          ...x,
          size: normalizedSize(x.size),
        })),
      },
      collections: [
        "new-arrivals",
        "racing-arrivals",
        ...(shirt ? ["team-shirts"] : []),
        ...(row.style === "Leather look" ? ["leather-look"] : []),
      ],
      ...dropCopy(row, name, theme.make),
    };
    const provenance = [row, ...related]
      .map((x) =>
        [x.source, x.sourceUrl, x.currency, x.price, x.sourceStatus].join(" "),
      )
      .join(" | ");
    put("theme", theme.key, theme, true);
    save(
      p,
      "Research " +
        inventory.date +
        " | " +
        provenance +
        (row.currency === "EUR" ? " | ECB 2026-12-17 EUR/USD 1.0711" : ""),
    );
  }
}
