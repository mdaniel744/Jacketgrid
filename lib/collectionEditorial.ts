import { link, motorPath, originalsPath } from "./model";
import type { Route } from "./shop";

type Guide = {
  heading: string;
  text: string;
  picks: [id: string, label: string][];
  related: [path: string, label: string][];
  compareChest?: [string, string];
};

const team = "/jackets/vintage-team-jackets";
const vintage = "/jackets/vintage-racing-jackets";
const leather = "/jackets/leather-jackets";
const leatherLook = "/jackets/leather-look-racing-jackets";
const f1 = "/motorsport/formula-1";

const guides: Record<string, Guide> = {
  "/jackets": {
    heading: "Where should the hem sit?",
    text: "A flight bomber gathers at the waist. A pit jacket with a straight hem hangs loose over a sweater. For a shorter cut, try the cropped satin Breakwater GP. Measure a jacket you like from the base of the collar to the hem before choosing a length.",
    picks: [
      ["T27-004", "North Arrow flight bomber"],
      ["T27-018", "North Arrow pit jacket"],
      ["T27-006", "Breakwater GP bomber"],
    ],
    related: [[team, "Vintage team jackets"]],
  },
  [motorPath]: {
    heading: "Find a design by its racing colors",
    text: "Start with the part of the jacket you see most. The black Mercedes-Benz AMG carries silver lettering down both sleeves. A white Red Bull jacket puts its largest graphic across the back. For a solid field of team color, look at the red Ferrari F1 style.",
    picks: [
      ["RCJ-AMG", "Black AMG bomber"],
      ["RCJ-D-S008", "White Red Bull jacket"],
      ["RCJ-D-S005", "Red Ferrari jacket"],
    ],
    related: [[team, "Vintage team styles"]],
  },
  [f1]: {
    heading: "Which F1 jacket works over a team polo?",
    text: "If you wear your jacket open, look for team details on the shoulders and back. McLaren’s black jacket has white piping at the front and a large team graphic behind. For a lighter color, the white Ferrari design puts a shield on each side of the opening.",
    picks: [
      ["RCJ-D-S040", "Black McLaren F1 jacket"],
      ["RCJ-D-S028", "White Ferrari F1 jacket"],
    ],
    related: [
      [motorPath + "/red-bull", "Red Bull jackets"],
      [motorPath + "/bmw", "BMW jackets"],
      [motorPath + "/mercedes-benz", "Mercedes-Benz jackets"],
    ],
  },
  "/motorsport/nascar": {
    heading: "Choosing a stock car jacket for layering",
    text: "The embroidered Bugs Bunny and Spider-Man designs both have a roomy cotton cut. Take a jacket that fits over your usual hoodie and lay it flat. Double the width between the underarms to compare with the chest measurement in the size guide.",
    picks: [
      ["RCJ-D-S045", "Bugs Bunny jacket"],
      ["RCJ-D-S018", "Spider-Man jacket"],
    ],
    compareChest: ["Bugs Bunny design", "Spider-Man design"],
    related: [[team, "Vintage team graphics"]],
  },
  [team]: {
    heading: "What gives a team jacket its vintage look?",
    text: "These are new jackets with details drawn from racing uniforms. On the black McLaren design, snaps and piping frame the sponsor patches. The Holden jacket uses the whole back for its touring car emblem. For a numbered design in canvas, denim or corduroy, try the Originals.",
    picks: [
      ["RCJ-D-S040", "McLaren in black"],
      ["RCJ-D-S014", "Holden in black and red"],
    ],
    related: [[vintage, "Vintage JacketGrid Originals"]],
  },
  [vintage]: {
    heading: "Choose by pocket layout",
    text: "The cream Speedway 51 has slanted pockets, while the rust version has large flaps. On the Coastal Circuit, blue denim has two chest pockets and sand has one. For a regular cut with a fold-down collar, try the Forest Stage in cotton corduroy.",
    picks: [
      ["T27-010", "Speedway 51 canvas"],
      ["T27-012", "Coastal Circuit denim"],
      ["T27-011", "Forest Stage corduroy"],
    ],
    related: [[team, "Vintage team and sponsor jackets"]],
  },
  [motorPath + "/ferrari"]: {
    heading: "Two pink Ferrari jackets, two cuts",
    text: "The pink F1 style has a relaxed cotton cut and a pale band behind the lettering. The regular-fit leather-look version uses polyurethane (PU) with white accents and a number on the back. Compare the chest before ordering the same size in both.",
    picks: [
      ["RCJ-D-S001", "Pink cotton F1 jacket"],
      ["RCJ-D-S015", "Pink leather-look jacket"],
    ],
    compareChest: ["cotton jacket", "PU jacket"],
    related: [[f1, "More F1 teams"]],
  },
  [motorPath + "/red-bull"]: {
    heading: "Navy, white or black?",
    text: "Choose navy cotton for the Infiniti lettering and stitched sleeves. White makes the large red back graphic stand out. For a darker jacket, look for the narrow blue shoulder trim on the black F1 style or the red shoulders on the black PU design.",
    picks: [
      ["RCJ-D-S003", "Navy cotton jacket"],
      ["RCJ-D-S008", "White cotton jacket"],
      ["RCJ-D-S023", "Black F1 jacket"],
      ["RCJ-D-S033", "Black and red leather look"],
    ],
    related: [[f1, "All F1 jackets"]],
  },
  [motorPath + "/bmw"]: {
    heading: "Spot the differences between black BMW jackets",
    text: "Pink piping follows the Petronas bomber up to a high collar. The black Sauber design uses white trim across the shoulders and back. If you carry a wallet to the track, the Petronas has an inside chest pocket.",
    picks: [
      ["RCJ-BMW", "Black and pink Petronas"],
      ["RCJ-D-S042", "Black BMW F1 jacket"],
    ],
    related: [[f1, "Other F1 colors"]],
  },
  [motorPath + "/mercedes-benz"]: {
    heading: "Choosing between West and Mercedes-McLaren",
    text: "On the padded West bomber, the two names sit just below the collar, leaving the lower back plain. The Mercedes-McLaren jackets carry both names in embroidery. Choose a gray accent on the relaxed cut or red on the regular-fit PU shell.",
    picks: [
      ["RCJ-WEST", "West bomber"],
      ["RCJ-D-S051", "Gray Mercedes-McLaren"],
      ["RCJ-D-S061", "Mercedes-McLaren with red trim"],
    ],
    related: [[motorPath + "/mclaren", "McLaren jackets"]],
  },
  [motorPath + "/mclaren"]: {
    heading: "Check the back graphic before choosing",
    text: "The black and orange jacket puts the Mastercard emblem alongside the team name on the back. Solid black leaves the large team graphic in focus. Both have a relaxed cut, so compare the chest with a jacket you wear over a polo.",
    picks: [
      ["RCJ-D-S002", "McLaren in black and orange"],
      ["RCJ-D-S040", "McLaren in black"],
    ],
    related: [[motorPath + "/mercedes-benz", "Mercedes-McLaren styles"]],
  },
  [motorPath + "/porsche"]: {
    heading: "How much room do you need?",
    text: "For a light sweater underneath, start with the relaxed embroidered jacket. The black and red leather-look style has a regular cut, red sleeves and gold and white lettering across the shoulders. Check how much space you have at the chest.",
    picks: [
      ["RCJ-D-S017", "Embroidered Porsche jacket"],
      ["RCJ-D-S070", "Black and red Porsche jacket"],
    ],
    compareChest: ["relaxed jacket", "regular cut"],
    related: [[leatherLook, "More leather-look jackets"]],
  },
  [leather]: {
    heading: "Find a collar to go with your usual layers",
    text: "The Rosso 27 has a short collar with two snaps. Midnight GT leaves more of a crew neck visible. On Gravel Line, the choice of color changes the collar too. Olive stands upright and tan folds down into points.",
    picks: [
      ["T27-001", "Rosso 27 cowhide"],
      ["T27-003", "Midnight GT lambskin"],
      ["T27-002", "Gravel Line goatskin"],
    ],
    related: [[leatherLook, "Explore leather-look styles"]],
  },
  [leatherLook]: {
    heading: "Which jackets use polyurethane?",
    text: "The Porsche Tricolor and the red, white and green Ferrari both use a smooth polyurethane (PU) shell with embroidery. The term leather look describes the finish. Check each material listing if you have a specific fabric in mind.",
    picks: [
      ["RCJ-D-S022", "Porsche Tricolor"],
      ["RCJ-D-S034", "Ferrari Tricolor"],
    ],
    related: [[leather, "Cowhide, goatskin and lambskin jackets"]],
  },
  "/collections/leather-look": {
    heading: "Car or motorcycle graphics?",
    text: "Look for the red, white and black panels around the Ducati Corse lettering or the wing motif that wraps around the cream Honda. Both are casual PU jackets for fans. For a car design with a large back graphic, try the Porsche with red sleeves.",
    picks: [
      ["RCJ-D-S075", "Ducati Corse panels"],
      ["RCJ-D-S041", "Honda in cream and red"],
      ["RCJ-D-S070", "Porsche in black and red"],
    ],
    related: [[leather, "Leather Originals"]],
  },
  [originalsPath]: {
    heading: "Follow a team number across styles",
    text: "Each fictional team has its own number. Look for No. 51 across the checks of the Turn Four windbreaker and the canvas Speedway jacket. No. 8 pairs a compass motif with a gathered waist on the flight bomber and a straight hem on the pit jacket.",
    picks: [
      ["T27-015", "Turn Four windbreaker"],
      ["T27-010", "Speedway 51 jacket"],
      ["T27-004", "North Arrow bomber"],
      ["T27-018", "North Arrow pit jacket"],
    ],
    related: [[vintage, "Vintage Originals"]],
  },
  "/collections/originals-picks": {
    heading: "Put together a Coastline weekend outfit",
    text: "Follow the wave across the Harbor GP pit jacket and the No. 63 twill cap. The navy jacket has a small chest pocket with a pencil slot. Choose teal if you prefer two lower flap pockets. The hem sits above the hips in both colors.",
    picks: [
      ["T27-016", "Harbor GP pit jacket"],
      ["T27-031", "Coastline racing cap"],
    ],
    related: [
      ["/collections/trackside-layers", "Trackside layers"],
      [originalsPath, "All Originals"],
    ],
  },
  "/collections/trackside-layers": {
    heading: "How to layer the No. 92 jersey",
    text: "The Relay 92 stripes run from collar to cuff. For room through the sleeves, try the relaxed Night Shift varsity jacket over the jersey. Midnight GT has a closer cut, so compare its sleeve and chest measurements with a jacket you wear over long sleeves.",
    picks: [
      ["T27-024", "Relay 92 jersey"],
      ["T27-009", "Night Shift varsity jacket"],
      ["T27-003", "Midnight GT leather jacket"],
    ],
    related: [
      ["/collections/originals-picks", "Originals picks"],
      [originalsPath, "All Originals"],
    ],
  },
  "/collections/gifts": {
    heading: "Gifts that don’t need a jacket size",
    text: "For a day at the track, the 18 L North Arrow daypack keeps a water bottle in a side pocket. For the commute, choose a 450 ml Coastline tumbler with a narrow grip or the larger 600 ml Forest Stage with its rally map design.",
    picks: [
      ["T27-036", "North Arrow daypack"],
      ["T27-040", "Coastline tumbler"],
      ["T27-041", "Forest Stage tumbler"],
    ],
    related: [[originalsPath, "All Originals"]],
  },
};

export function collectionGuide(path: string, routes: Record<string, Route>) {
  const guide = guides[path];
  if (!guide || !routes[path] || routes[path].target) return;
  const links: { href: string; label: string }[] = [];
  const measurements: number[] = [];
  for (const [id, label] of guide.picks) {
    // Retire the comparison if a featured design leaves this assortment.
    const p = routes[path].products.find((item) => item.id === id);
    if (!p) return;
    links.push({ href: link(p), label });
    if (guide.compareChest && p.variants.some((v) => v.size === "M")) {
      const row = p.drop?.measurements.find((m) => m.size === "M");
      if (row && row.chest > 0) measurements.push(row.chest);
    }
  }
  for (const [href, label] of guide.related) {
    if (routes[href] && !routes[href].target) links.push({ href, label });
  }
  let text = guide.text;
  if (guide.compareChest && measurements.length === 2) {
    const [a, b] = measurements;
    const [first, second] = guide.compareChest;
    text +=
      a === b
        ? ` Both jackets measure ${a} cm around the chest in size M.`
        : ` In size M, the ${first} measures ${a} cm around the chest and the ${second} measures ${b} cm.`;
  }
  return { heading: guide.heading, text, links };
}
