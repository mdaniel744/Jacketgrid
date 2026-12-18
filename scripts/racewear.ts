import { saveWithSeo } from "./productSeo";
import { get, put, doc, json } from "../lib/db";
import {
  slug,
  type Theme,
  type Product,
  type Category,
  type Settings,
} from "../lib/model";

const adult = ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
const categories: Category[] = [
  {
    key: "vest",
    type: "apparel",
    department: "Racing Apparel",
    name: "Racing Vests",
    slug: "racing-vests",
    sizes: adult,
    closure: "Full zip",
  },
  {
    key: "crew",
    type: "apparel",
    department: "Racing Apparel",
    name: "Pit Crew Shirts",
    slug: "pit-crew-shirts",
    sizes: adult,
    closure: "Button front",
  },
];
type Accessory = {
  key: string;
  name: string;
  make: string;
  model: string;
  category: "cap" | "vest" | "crew";
  color: string;
  listing: string;
  intro: string;
  detail: string;
  features: string;
  views: [number, string, string][];
};
// Supplier listing snapshots, 18 December 2026. Only the pictured version and
// confirmed adult options are included. Price schedules are in USD cents.
const items: Accessory[] = [
  {
    key: "ALFACAP",
    name: "Alfa Romeo Style Racing Cap",
    make: "Alfa Romeo",
    model: "Crest",
    category: "cap",
    color: "Black",
    listing: "alfa-romeo-baseball-sports-cap-with-adjustable-strap",
    intro:
      "A round embroidered crest sits low on the black crown. A narrow line of contrast follows the peak.",
    detail:
      "Black stitching keeps the panel seams subtle around the red cross and green serpent. The curved brim shades your eyes, and the rear strap lets you adjust the fit.",
    features: "Curved peak and embroidered crest",
    views: [
      [0, "Front", "Black cotton cap with a round crest above the curved brim"],
      [0, "Detail", "Enlarged view of the multicolor embroidery"],
    ],
  },
  {
    key: "CAMCAP",
    name: "Camaro Style Racing Cap",
    make: "Chevrolet",
    model: "Camaro",
    category: "cap",
    color: "Black",
    listing: "alfa-romeo-baseball",
    intro:
      "A red flag and a checkered flag meet above the curved peak of this adjustable cotton cap.",
    detail:
      "The Camaro lettering runs along the side, leaving the crossed flags alone on the front. Turn the cap around to see the cutout at the rear and the strap that adjusts the fit.",
    features: "Crossed flags and side lettering",
    views: [
      [1, "Side", "Camaro lettering and embroidered flags at an angle"],
      [0, "Front", "Crossed flags centered on the black crown"],
      [2, "Back", "Rear opening and adjustable strap"],
    ],
  },
  {
    key: "CAMVEST",
    name: "Camaro Style Racing Vest",
    make: "Chevrolet",
    model: "Camaro",
    category: "vest",
    color: "Black & Red",
    listing: "camaro-vest-black-and-red",
    intro:
      "Red inserts curve under the arms of this black, lightly padded vest. A small Camaro script sits at the chest.",
    detail:
      "The red panels follow the side seams to the hem. Across the back, larger silver lettering stands out against the black shell. The stand collar zips up to the neck and a smooth satin lining covers the embroidery inside.",
    features: "Light insulation and satin lining",
    views: [
      [0, "Front", "High collar with a small Camaro chest script"],
      [1, "Back", "Silver script across the shoulders and red side panels"],
    ],
  },
  {
    key: "C1VEST",
    name: "Corvette C1 Style Racing Vest",
    make: "Chevrolet",
    model: "Corvette C1",
    category: "vest",
    color: "Black & Yellow",
    listing: "corvette-c1-vest-black-and-yellow",
    intro:
      "A white Chevrolet outline balances the round Corvette emblem on either side of the zip.",
    detail:
      "Bright yellow panels trace the edges of the black shell, with a larger circular motif centered high on the back. The sleeveless cut leaves room for shirt sleeves, while light padding and a satin lining add warmth through the body.",
    features: "Satin lining and light padding",
    views: [
      [
        0,
        "Front",
        "Yellow inserts below each arm and embroidered chest motifs",
      ],
      [1, "Back", "Round Corvette emblem between the shoulders"],
    ],
  },
  {
    key: "ALFASHIRT",
    name: "Alfa Romeo Style Pit Crew Shirt",
    make: "Alfa Romeo",
    model: "Pit crew",
    category: "crew",
    color: "Red & Black",
    listing: "alfa-romeo-crew-shirt",
    intro:
      "Black cuffs and a pointed black collar frame this red, short-sleeved pit shirt. Two buttoned chest pockets sit below the embroidery.",
    detail:
      "The white buttons continue down the center of the medium-weight cotton shirt. The green clover on one side of the chest picks up a color in the Alfa Romeo crest, which also appears at a larger scale across the back.",
    features: "Two flap pockets and short sleeves",
    views: [
      [0, "Front", "Black collar and sleeve bands on red cotton"],
      [1, "Back", "Large round emblem below the shoulder seam"],
    ],
  },
  {
    key: "BMWSHIRT",
    name: "BMW Petronas Style Pit Crew Shirt",
    make: "BMW",
    model: "Petronas",
    category: "crew",
    color: "Navy & White",
    listing: "bmw-petronas-crew-shirt-dark-blue-and-white",
    intro:
      "The two white pocket flaps and matching sleeve bands stand out against the dark blue cotton.",
    detail:
      "A line of white buttons runs from the pointed collar to the hem. Embroidered lettering on the upper sleeves adds detail when the shirt is seen from the side. Double stitching reinforces the medium-weight fabric.",
    features: "Contrast pocket flaps and short sleeves",
    views: [
      [0, "Front", "White pocket flaps, white buttons and dark blue collar"],
      [2, "Sleeve", "Embroidered lettering down the sleeve"],
      [1, "Detail", "Petronas lettering and the embroidered BMW roundel"],
    ],
  },
];
export function seedRacewear(seoInstalled = false) {
  for (const category of categories)
    put("category", category.key, category, true);
  for (const row of items) {
    const id = "RCA-" + row.key;
    const cap = row.category === "cap",
      vest = row.category === "vest";
    const base = cap ? 3995 : vest ? 16900 : 12900;
    const increments =
      row.key === "ALFASHIRT"
        ? [0, 0, 0, 0, 0, 1000, 1500, 2000]
        : [0, 0, 0, 0, 0, 1000, 1995, 2495];
    const theme: Theme = {
      key: id,
      team: row.make,
      make: row.make,
      model: row.model,
      motif: row.features,
      series: "Racing accessories",
      competitor: { name: "", alias: "", number: 0 },
    };
    put("theme", id, theme, true);
    if (seoInstalled && get("SELECT id FROM products WHERE id=?", id)) continue;
    const p: Product = {
      id,
      slug: slug(row.name),
      name: row.name,
      category: row.category,
      theme: id,
      description: row.detail,
      intro: row.intro,
      material: cap ? "Cotton" : vest ? "Microfiber shell" : "100% cotton",
      format: cap
        ? "One size · Adjustable strap"
        : vest
          ? "Sleeveless"
          : "Short sleeves",
      colors: [row.color],
      collections: [],
      chart: [],
      pockets: row.features,
      care: cap
        ? "Reshape the crown and peak after wear. Follow the care label and avoid rubbing the embroidery."
        : vest
          ? "Close the zip before cleaning. Follow the sewn-in instructions and keep direct heat away from the satin and embroidery."
          : "Machine wash according to the garment label. Turn inside out to reduce friction on the stitching.",
      personalizable: false,
      seo: row.name + " in " + row.color,
      meta: row.intro,
      variants: (cap ? ["Adjustable"] : adult).map((size, i) => ({
        size,
        color: row.color,
        sku: id + "-" + size.toUpperCase(),
        stock: 5,
        priceCents: base + increments[i],
        compareAtCents: null,
      })),
      media: {
        [row.color]: row.views.map(([n, view, info]) => ({
          src: "/photos/" + id + "-" + n + ".webp",
          alt: [row.name, row.color, view, info].join(" · "),
        })),
      },
      demo: true,
      status: "published",
    };
    saveWithSeo(
      p,
      "Race Car Jackets · Private preview · 2026-12-18 · Stock and rights unverified · https://racecarjackets.shop/pd-" +
        row.listing +
        ".cfm",
    );
  }
  // Apply the new layout once, respecting customized store settings.
  if (doc("migrations", "racing-store-v1", false)) return;
  const s = doc<Settings>("config", "store", {} as Settings);
  if (s.hero === "Wear your number.") s.hero = "Racing jackets.";
  if (s.heroImage === "/hero.webp" && s.heroLink === "T27-007") {
    s.heroImage = "/circuit.webp";
    s.heroLink = "RCJ-VOD";
  }
  if (json(s.edit) === json(["T27-007", "T27-001", "T27-004", "T27-010"]))
    s.edit = ["RCJ-VOD", "RCJ-BMW", "RCJ-RX8", "RCJ-SUB"];
  if (
    json(s.home) ===
    json([
      "styles",
      "edit",
      "teams",
      "vehicles",
      "personalize",
      "new-arrivals",
      "gifts",
    ])
  )
    s.home = ["edit", "styles", "racewear", "personalize", "originals"];
  if (
    json(s.nav) ===
    json([
      "jackets",
      "apparel",
      "accessories",
      "motorsport",
      "personalize",
      "sale",
    ])
  )
    s.nav = ["jackets", "accessories", "originals", "personalize", "sale"];
  if (s.domain === "http://127.0.0.1:4528") s.domain = "http://127.0.0.1:4529";
  put("config", "store", s);
  const policies = doc<Record<string, string>>("config", "policies", {});
  if (policies.about?.startsWith("A number on a sleeve")) {
    policies.about =
      "Turn 27 is a racing jacket store for fans who follow a favorite car, from the Corvette C1 to the Subaru rally team. We also carry embroidered caps, pit crew shirts and vests. Turn 27 Originals brings our six fictional teams together in one collection.";
    put("config", "policies", policies);
  }
  put("migrations", "racing-store-v1", true, true);
}
