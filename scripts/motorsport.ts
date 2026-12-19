import { saveWithSeo } from "./productSeo";
import { get, put } from "../lib/db";
import { slug, type Product, type Theme } from "../lib/model";

// Checked adult options shared by every listed color. Kids and custom measurements
// are intentionally excluded. The stock below is only a local checkout fixture.
const rates = {
  regular: [0, 0, 1995, 1995, 2495, 2995, 3995, 4995],
  large: [0, 0, 0, 1995, 2495, 2995, 3995, 4995],
  extended: [0, 0, 0, 2495, 2495, 2795, 2995, 3795],
  volkswagen: [0, 0, 0, 0, 0, 1000, 1995, 2495],
};
const sizes = ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
type Design = {
  code: string;
  make: string;
  model: string;
  series: string;
  title: string;
  variants: [color: string, asset: string, path: string][];
  rate: keyof typeof rates;
  intro: string;
  detail: string;
  back: string;
  blend?: boolean;
  zipped?: boolean;
};
const formula = "Single-seater",
  road = "Performance cars",
  classic = "American classics";
const designs: Design[] = [
  {
    code: "CAD",
    make: "Cadillac",
    model: "Racing",
    series: classic,
    title: "Cadillac Style Racing Jacket",
    variants: [
      ["Pink & Black", "cadillac-pink", "cadillac-racing"],
      ["Royal Blue & Black", "cadillac-blue", "cadillac"],
    ],
    rate: "regular",
    intro:
      "A black body gives the bright sleeves and high collar a clean edge. Choose pink for script down the arms or royal blue for a piped shoulder line.",
    detail:
      "The pink version carries a small crest over the heart and cursive lettering at the shoulders. On the blue version, fine white piping follows the yoke and a striped emblem sits opposite the crest. Light padding fills out the bomber shape, with elastic at the waist and cuffs.",
    back: "Cadillac crest and script centered on the black back panel",
  },
  {
    code: "VOD",
    make: "Ferrari",
    model: "Vodafone",
    series: formula,
    title: "Ferrari Vodafone Style Racing Jacket",
    variants: [
      [
        "Red & Black",
        "ferrari-black",
        "ferrari-vodafone-racing-jacket-red-black",
      ],
      [
        "Red & White",
        "ferrari-white",
        "ferrari-vodafone-racing-jacket-red-white",
      ],
    ],
    rate: "regular",
    blend: true,
    zipped: true,
    intro:
      "The broad chest band splits at the zip. The red and black version has a horse on the back, while the white band pairs with black shoulder stripes.",
    detail:
      "Compare the rear views before choosing. The white chest band comes with a striped block and two small emblems between the shoulders. The black band pairs with white piping around the collar. A satin lining covers the backs of the embroidery.",
    back: "Shoulder stripes and center embroidery",
  },
  {
    code: "RX8",
    make: "Mazda",
    model: "RX-8",
    series: road,
    title: "Mazda RX-8 Style Racing Jacket",
    variants: [["Yellow & Black", "rx8", "mazda-rx-8-jacket-yellow-and-black"]],
    rate: "large",
    intro:
      "Yellow panels frame a wide black band across the body. A white Mazda wordmark stands out even with the jacket zipped to the collar.",
    detail:
      "Black sleeves carry small shoulder details and run into dark gathered cuffs. The yellow lower panel keeps the pocket openings discreet. The lining separates the stitched artwork from your shirt.",
    back: "White RX-8 script across the wide black band",
  },
  {
    code: "SUB",
    make: "Subaru",
    model: "World Rally Team",
    series: "Rally",
    title: "Subaru Rally Style Racing Jacket",
    variants: [["Navy & White", "subaru", "subaru-jacket-dark-blue-white"]],
    rate: "extended",
    blend: true,
    zipped: true,
    intro:
      "White lower sleeves set off the navy upper arms. A small star cluster sits above the larger rally lettering on the front.",
    detail:
      "Fine white lines trace the shoulders and lead into lettering on the outer forearms. The navy back keeps the rally motif high between the shoulder blades. The internal zip pocket keeps keys separate from the two hand pockets.",
    back: "White star cluster and rally lettering on a navy back",
  },
  {
    code: "WEST",
    make: "Mercedes-Benz",
    model: "West McLaren",
    series: formula,
    title: "Mercedes-Benz West Style F1 Jacket",
    variants: [["Black", "west", "mercedes-benz-west-f1-racing-jacket"]],
    rate: "regular",
    blend: true,
    zipped: true,
    intro:
      "White shoulder piping and a narrow flash of red pick out the lettering on this black West design.",
    detail:
      "The McLaren wordmark divides across the front fastening. Both upper arms repeat the West motif, leaving the lower half of the shell plain. The stand collar closes high at the neck and the sleeves gather into elastic cuffs.",
    back: "Stacked Mercedes-Benz and West lettering below the collar",
  },
  {
    code: "BMW",
    make: "BMW",
    model: "Petronas",
    series: formula,
    title: "BMW Petronas Style Racing Jacket",
    variants: [
      ["Black & Pink", "bmw", "bmw-petronas-racing-jacket-black-and-pink"],
    ],
    rate: "large",
    intro:
      "Two hot pink bands frame the Petronas lettering on the chest. Matching pocket edges make this one easy to spot from the stands.",
    detail:
      "Narrow pink piping follows the shoulders and a single stripe wraps each arm. The high black collar and gathered waist keep the silhouette compact. The embroidered front includes a blue and white roundel.",
    back: "BMW roundel above pink Petronas lettering",
  },
  {
    code: "C1",
    make: "Chevrolet",
    model: "Corvette C1",
    series: classic,
    title: "Chevrolet Corvette C1 Style Racing Jacket",
    variants: [
      ["Black & Red", "c1", "corvette-c1-racing-jacket-black-and-red-sleeves"],
    ],
    rate: "extended",
    intro:
      "Bright red sleeves and white shoulder piping bring the early Corvette colors to a simple black zip front.",
    detail:
      "A small crossed-flags emblem sits to one side of the chest. Follow the piping to the back for a much larger circular version, with Chevrolet across the top and Corvette script below. The high collar and black cuffs echo the body.",
    back: "Large circular Chevrolet Corvette crossed-flags emblem",
  },
  {
    code: "GTR",
    make: "Nissan",
    model: "GT-R",
    series: road,
    title: "Nissan GT-R Style Racing Jacket",
    variants: [["Black", "gtr", "nissan-gtr-jacket-black"]],
    rate: "regular",
    blend: true,
    zipped: true,
    intro:
      "The red R at the chest is the only bright accent on this black GT-R design. White piping follows the shoulder seams.",
    detail:
      "A round emblem balances the GT-R lettering across the zip. The wider Nissan lettering sits below, leaving a broad plain panel toward the waist. A second red R sits high on the back just below the collar.",
    back: "Compact red and white GT-R emblem at the nape",
  },
  {
    code: "ALFA",
    make: "Alfa Romeo",
    model: "Quadrifoglio",
    series: road,
    title: "Alfa Romeo Style Racing Jacket",
    variants: [["Black & Gold", "alfa", "alfa-romeo-jacket-black"]],
    rate: "large",
    intro:
      "Gold script runs across a black shell, with a green clover on one side and a circular crest on the other.",
    detail:
      "The narrow gold shoulder lines follow the seams into the sleeves. A high collar and gathered hem frame a roomy body. On the back, the gold script arches above a larger multicolor crest.",
    back: "Curved Alfa Romeo lettering and a gold-edged crest",
  },
  {
    code: "AMG",
    make: "Mercedes-Benz",
    model: "AMG",
    series: road,
    title: "Mercedes-Benz AMG Style Racing Jacket",
    variants: [["Black", "amg", "mercedes-benz-amg-jacket-black"]],
    rate: "regular",
    blend: true,
    zipped: true,
    intro:
      "Silver lettering runs down both sleeves and across the front, making the AMG design visible from the side as well as head-on.",
    detail:
      "Small red and blue accents break up the black chest and shoulder panels. A star sits on the opposite chest above the wide AMG lettering. Inside, the satin lining covers the reverse of the stitch work.",
    back: "Silver star and AMG embroidery below a small blue emblem",
  },
  {
    code: "MX5",
    make: "Mazda",
    model: "MX-5 Miata",
    series: road,
    title: "Mazda MX-5 Miata Style Racing Jacket",
    variants: [["Black", "mx5", "mazda-mx-5-miata-racing-jacket"]],
    rate: "large",
    blend: true,
    zipped: true,
    intro:
      "A single silver Mazda emblem sits over the zip on this black Miata jacket. The model name appears in warm gold on the back.",
    detail:
      "Thin white piping traces the shoulder panels, with plain sleeves and a high stand collar. A smooth lining covers the embroidery. Slip small valuables into the zipped chest pocket on the inside.",
    back: "Gold MX-5 Miata script beneath the Mazda wordmark",
  },
  {
    code: "VW",
    make: "Volkswagen",
    model: "Racing",
    series: road,
    title: "Volkswagen Style Racing Jacket",
    variants: [
      [
        "Black & Blue",
        "vw",
        "vw-volkswagen-racing-jacket-black-with-blue-embroidery",
      ],
    ],
    rate: "volkswagen",
    intro:
      "A small blue roundel and compact racing embroidery leave the center of the black shell clear.",
    detail:
      "White piping wraps over the shoulder seam. Turn the jacket around and the roundel fills the upper back above white Racing lettering. The satin lining covers the thread backing, and the elastic cuffs sit close to the wrists.",
    back: "Oversized blue Volkswagen roundel with white Racing lettering",
  },
  {
    code: "SAN",
    make: "Ferrari",
    model: "Santander",
    series: formula,
    title: "Ferrari Santander Style F1 Jacket",
    variants: [
      ["Black & Red", "santander", "ferrari-santander-f1-jacket-black"],
    ],
    rate: "regular",
    blend: true,
    zipped: true,
    intro:
      "A red band carries the Santander lettering across this black jacket. Red side inserts echo the band under each arm.",
    detail:
      "Small rectangular motifs flank the stand collar and continue onto both upper sleeves. The satin-lined body ends in a dark gathered waistband. A red horse and wordmark occupy the upper back.",
    back: "Red horse above red lettering on a black panel",
  },
];

// Race Car Jackets adult chart, Jacket-size-chart-2014.jpg. The first
// column is the upper limit of a 2-inch body chest range. Store in cm.
export const motorChart = [
  [36, 25, 19.5, 27.5, 23],
  [40, 26, 21, 28.5, 24],
  [44, 27, 23, 29.5, 25],
  [48, 28, 25, 31.5, 26],
  [52, 29, 25, 31.5, 26],
  [56, 30, 25.5, 32, 27],
  [60, 31, 26, 34, 28],
  [64, 32, 27, 36, 29],
].map((row) => row.map((inches) => Number((inches * 2.54).toFixed(2))));
export function seedMotorsport(seoInstalled = false) {
  for (const row of designs) {
    const id = "RCJ-" + row.code;
    const theme: Theme = {
      key: id,
      series: row.series,
      make: row.make,
      model: row.model,
      team: row.make,
      motif: row.back,
      competitor: { name: "", alias: "", number: 0 },
    };
    put("theme", id, theme, true);
    if (seoInstalled && get("SELECT id FROM products WHERE id=?", id)) continue;
    const material = row.blend
      ? "Cotton and polyester microfiber"
      : "Microfiber blend";
    const p: Product = {
      id,
      slug: slug(row.title),
      name: row.title,
      category: "bomber",
      theme: id,
      material,
      fit: "Bomber",
      colors: row.variants.map(([color]) => color),
      collections: [],
      personalizable: true,
      intro: row.intro,
      description: row.detail,
      pockets:
        row.code === "WEST"
          ? "Light padding"
          : row.zipped
            ? "Two hand pockets and a zipped inner pocket"
            : "Two outer pockets and an inside chest pocket",
      chart: motorChart,
      care: "Fasten the zip and protect the embroidered areas from friction. Follow the sewn-in label before washing or drying. Keep direct heat away from the stitching.",
      seo: row.title + " | " + row.series,
      meta: row.intro,
      status: "published",
      unverified: true,
      variants: row.variants.flatMap(([color]) =>
        sizes.map((size, i) => ({
          sku: id + "-" + slug(color).toUpperCase() + "-" + size,
          size,
          color,
          stock: 5,
          priceCents: 18900 + rates[row.rate][i],
          compareAtCents: null,
        })),
      ),
      media: Object.fromEntries(
        row.variants.map(([color, asset]) => [
          color,
          ["Front", "Back", "Detail"].map((view, i) => ({
            src: "/photos/RCJ-" + asset + "-" + (i === 1 ? 1 : 0) + ".webp",
            alt: [
              row.title,
              color,
              view,
              i === 1
                ? row.back
                : i === 2
                  ? "collar and chest embroidery"
                  : "zip front and sleeves",
            ].join(" · "),
          })),
        ]),
      ),
    };
    saveWithSeo(
      p,
      "Race Car Jackets · 2026-12-18 · Preview only. Rights and supply unverified. " +
        row.variants
          .map(
            ([color, , path]) =>
              color + " https://racecarjackets.shop/pd-" + path + ".cfm",
          )
          .join(" | "),
    );
  }
}
