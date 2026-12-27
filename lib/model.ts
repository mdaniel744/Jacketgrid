export type Category = {
  key: string;
  department: string;
  name: string;
  slug: string;
  type: string;
  sizes: string[];
  closure: string;
};
export type Theme = {
  key: string;
  series: string;
  team: string;
  competitor: { name: string; alias: string; number: number };
  make: string;
  model: string;
  motif: string;
};
export type Variant = {
  sku: string;
  ecomSlug?: string;
  color: string;
  size: string;
  stock: number;
  priceCents: number;
  compareAtCents: number | null;
  starts?: string;
  ends?: string;
};
export type Shot = {
  src: string;
  alt: string;
  title?: string;
  description?: string;
  view?: string;
};
export type Drop = {
  seller: string;
  refs: string[];
  kind: string;
  measurements: {
    size: string;
    chest: number;
    length: number;
    shoulder?: number;
    sleeve: number;
  }[];
};
export type Product = {
  drop?: Drop;
  id: string;
  slug: string;
  name: string;
  category: string;
  theme: string;
  description: string;
  material: string;
  fit?: string;
  format?: string;
  colors: string[];
  collections: string[];
  personalizable: boolean;
  variants: Variant[];
  media: Record<string, Shot[]>;
  care: string;
  tags?: string[];
  focusKeyphrase?: string;
  seo: string;
  meta: string;
  intro: string;
  // Verification controls external listings, independently of sellable stock.
  unverified: boolean;
  offerConfirmed?: boolean;
  status: string;
  chart: number[][];
  pockets: string;
};
export type Settings = {
  brand: string;
  logo: string;
  legal: string;
  contact: string;
  phone: string;
  address: string;
  shipsFrom: string;
  supportHours: string;
  profileConfirmed: boolean;
  mailDays: number;
  refundDays: number;
  locale: string;
  currency: string;
  domain: string;
  zone: string;
  accent: string;
  threshold: number;
  standard: number;
  express: number;
  embroidery: number;
  returnDays: number;
  hero: string;
  heroLink: string;
  heroImage: string;
  banner: string;
  edit: string[];
  home: string[];
  nav: string[];
  tax: number;
  taxConfigured: boolean;
};
export type Coupon = { code: string; percent: number; enabled: boolean };
export type Rules = {
  threads: string[];
  placements: Record<string, string[]>;
  days: number;
};
export type Catalog = {
  products: Product[];
  themes: Theme[];
  categories: Category[];
  collections: Record<string, string>;
  settings: Settings;
  policies: Record<string, string>;
  rules: Rules;
};
export const lettering = ["Block", "Italic", "Serif"] as const;
export const textSizes = ["Small", "Standard"] as const;
export const validText = (s: string) =>
  /^[A-Za-z0-9 .'-]{1,12}$/.test(s.trim()) && /[a-zA-Z0-9]/.test(s);
export const isMotor = (p: Product) => p.theme.startsWith("RCJ-");
export const isRacingAccessory = (p: Product) => p.theme.startsWith("RCA-");
export const isSourceTheme = (t: Theme) =>
  t.key.startsWith("RCJ-") || t.key.startsWith("RCA-");
export const guidePath = "/guides/choosing-a-racing-jacket";
export const motorPath = "/motorsport/car-jackets";
export const originalsPath = "/collections/jacketgrid-originals";
export const racingCapsPath = "/collections/racing-caps";
export const pitCrewPath = "/collections/pit-crew";
export const racingAccessoriesPath = "/motorsport/racing-accessories";
export const makePath = (t: Theme) => motorPath + "/" + slug(t.make);
export type Custom = {
  font?: (typeof lettering)[number];
  scale?: (typeof textSizes)[number];
  text: string;
  thread: string;
  placement: string;
  confirmed: boolean;
};
export const embroiderySummary = (x: Custom) =>
  [
    "“" + x.text + "”",
    x.thread,
    x.placement === "Sleeve"
      ? "Right sleeve"
      : x.placement === "Chest"
        ? "Right chest"
        : x.placement,
    x.font || "Block",
    x.scale || "Standard",
  ].join(" · ");
export type Item = { sku: string; qty: number; custom?: Custom };
export type Cart = { items: Item[]; code: string };
export type Customer = { id: string; email: string; role: string };
export type Session = { owner: string; user: Customer | null; token: string };
export type Line = Item & {
  id: string;
  name: string;
  image: string;
  slug: string;
  color: string;
  size: string;
  price: number;
  discount: number;
  original: number;
  fee: number;
  stock: number;
  placements: string[];
};
export type Quote = {
  currency: string;
  taxConfigured: boolean;
  lines: Line[];
  subtotal: number;
  sale: number;
  discount: number;
  fees: number;
  shipping: number;
  tax: number;
  total: number;
  code: string;
  express: boolean;
  eta: string;
  slow: boolean;
  free: number;
};
// Compare what was reviewed, without blocking a sale solely because another unit sold.
export const reviewedOrder = (cart: Cart, quote: Quote) =>
  JSON.stringify([
    cart.items,
    cart.code,
    quote.currency,
    quote.express,
    quote.shipping,
    quote.taxConfigured,
    quote.tax,
    quote.eta,
    quote.lines.map((l) => [l.id, l.color, l.size, l.price, l.fee, l.discount]),
  ]);
export type Address = {
  name: string;
  street: string;
  unit?: string;
  city: string;
  state: string;
  zip: string;
  country: "US";
};
// Keep the historical labels for order history and settlements.
export const paymentLabels = {
  credit_card: "Credit card",
  debit_card: "Debit card",
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
  bank_transfer: "Bank transfer",
  crypto: "Cryptocurrency",
} as const;
export type PaymentMethod = keyof typeof paymentLabels;
export const orderPayment = "bank_transfer" as const;
export type Snapshot = {
  paymentMethod?: PaymentMethod;
  phone?: string;
  quote: Quote;
  address: Address;
  billing: Address;
  email: string;
  currency: string;
};
export type Order = {
  id: string;
  invoiceStatus?: "pending" | "sent" | "stopped" | null;
  invoiceSentAt?: string | null;
  invoiceSeller?: Pick<
    Settings,
    "brand" | "legal" | "contact" | "phone" | "address"
  >;
  owner: string;
  attempt: string;
  snapshot: Snapshot;
  status: string;
  tracking: string;
  restocked: number;
  paidAt?: string;
  paymentReference?: string;
  refundReference?: string;
  refundedAt?: string;
  created: string;
};
export type CustomerOrder = Pick<
  Order,
  | "id"
  | "status"
  | "created"
  | "invoiceStatus"
  | "snapshot"
  | "tracking"
  | "paidAt"
  | "refundedAt"
>;
export type Review = {
  id: string;
  product: string;
  author: string;
  body: string;
  approved: boolean;
  order: string;
};
export type Service = {
  id: string;
  order: string;
  type: string;
  note: string;
  status: string;
  owner: string;
};
export type Inquiry = {
  id: string;
  email: string;
  message: string;
  topic?: string;
  orderRef?: string;
  status: string;
};
export type Shopper = {
  promo?: Coupon;
  cart: Cart;
  quote: Quote;
  wish: string[];
  recent: string[];
  user: Customer | null;
};
export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[.’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const dep = (c: Category) =>
  c.type === "jacket"
    ? "jackets"
    : c.type === "apparel"
      ? "apparel"
      : "accessories";
export const categoryUrl = (c: Category) => "/" + dep(c) + "/" + c.slug;
export const vehicleUrl = (t: Theme) =>
  "/vehicles/" + slug(t.make) + "/" + slug(t.model);
export const money = (n: number, s?: Pick<Settings, "currency" | "locale">) =>
  new Intl.NumberFormat(s?.locale || "en-US", {
    style: "currency",
    currency: s?.currency || "USD",
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export const colors: Record<string, string> = {
  Red: "#bd211f",
  Black: "#18191b",
  Olive: "#65673f",
  Tan: "#b3926b",
  Navy: "#23334d",
  Ivory: "#f1ebda",
  Rust: "#ad4524",
  Teal: "#166166",
  Stone: "#c5bfb2",
  Plum: "#592e4f",
  Cream: "#efe3c7",
  Green: "#28583b",
  Blue: "#30569c",
  Sand: "#d7b992",
  Orange: "#f06e16",
  Silver: "#bfc3c8",
  Yellow: "#e4ac18",
  Charcoal: "#434346",
  "Ice blue": "#b2d9f4",
  White: "#fff",
  Gold: "#f5c045",
  Pink: "#e982a9",
  Grey: "#888b90",
  "Navy Blue": "#172c52",
  "Dark Pink": "#b42b68",
  Purple: "#663b87",
  Mint: "#7ac9af",
  "Mint Green": "#8fc6ae",
  Brown: "#67412d",
  Multicolor: "linear-gradient(135deg,#c92721,#eef1ec,#315397)",
  "As shown": "linear-gradient(135deg,#15161d 50%,#cad0da 50%)",
  "Royal blue": "#224fbb",
  "Pink & Black": "linear-gradient(135deg,#f195b7 50%,#171415 50%)",
  "Royal Blue & Black": "linear-gradient(135deg,#285abb 50%,#131315 50%)",
  "Red & White": "linear-gradient(135deg,#d61922 50%,white 50%)",
  "Red & Black": "linear-gradient(135deg,#d61922 50%,#191919 50%)",
  "Yellow & Black": "linear-gradient(135deg,#ffde35 50%,#151515 50%)",
  "Black & Yellow": "linear-gradient(135deg,#181818 50%,#ffdc23 50%)",
  "Black & Red": "linear-gradient(135deg,#181818 50%,#d61922 50%)",
  "Black & Pink": "linear-gradient(135deg,#181818 50%,#f347d2 50%)",
  "Black & Gold": "linear-gradient(135deg,#181818 50%,#e3ae36 50%)",
  "Black & Blue": "linear-gradient(135deg,#181818 50%,#30569c 50%)",
  "Navy & White": "linear-gradient(135deg,#23334d 50%,white 50%)",
};
export function swatch(name: string) {
  if (colors[name]) return colors[name];
  const parts = name.split(" & ");
  if (parts.length < 2) return "#b4b9c1";
  return (
    "linear-gradient(135deg," +
    parts
      .map(
        (part, i) =>
          (colors[part] || "#b4b9c1") +
          " " +
          (i * 100) / parts.length +
          "% " +
          ((i + 1) * 100) / parts.length +
          "%",
      )
      .join(",") +
    ")"
  );
}
export const link = (p: Product, color?: string, size?: string) =>
  "/products/" +
  p.slug +
  (color
    ? "?color=" +
      slug(color) +
      (size ? "&size=" + encodeURIComponent(size) : "")
    : "");
// A card's first photo already describes the product's default selection.
// Keep explicit options on order links, shared URLs and SKU offers.
export function cardLink(p: Product, color: string, size?: string) {
  return color === p.colors[0] && !size ? link(p) : link(p, color, size);
}
export const timeline = {
  handling: 2,
  standard: [3, 5],
  express: [1, 2],
} as const;
export function shippingWindow(express = false, extra = 0) {
  const range = express ? timeline.express : timeline.standard;
  return (
    range.map((n) => timeline.handling + extra + n).join("–") +
    " business days after payment"
  );
}
export function delivery(
  s: Settings,
  express = false,
  extra = 0,
  now = new Date(),
) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: s.zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  function day(n: number) {
    const d = new Date(parts + "T12:00:00Z");
    while (n) {
      d.setUTCDate(d.getUTCDate() + 1);
      if (d.getUTCDay() % 6) n--;
    }
    return d.toLocaleDateString(s.locale, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  }
  const range = express ? timeline.express : timeline.standard;
  return range.map((n) => day(timeline.handling + extra + n)).join(" - ");
}
export const position = (p: Product, r: Rules) =>
  p.personalizable
    ? (r.placements[p.category] || []).filter(
        (place) => !["RCJ-AMG", "RCJ-SUB"].includes(p.id) || place === "Chest",
      )
    : [];
export function optionsFor(p: Product, q: URLSearchParams) {
  const v = p.variants.find((v) => v.sku === q.get("variant")),
    color =
      v?.color ||
      p.colors.find((c) => slug(c) === slug(q.get("color") || "")) ||
      p.colors[0],
    vs = p.variants.filter((v) => v.color === color),
    size = v?.size || (vs.length === 1 ? vs[0].size : q.get("size") || "");
  return {
    color,
    size,
    view: Math.max(
      0,
      Number(q.get("view")) ||
        (p.media[color].some((x) => x.view)
          ? p.media[color].map((x) => x.view?.toLowerCase() || "")
          : ["front", "back", "detail", "fit"]
        ).indexOf(q.get("view")?.toLowerCase() || ""),
    ),
  };
}
export function resolve(t: Theme) {
  return {
    team: "/teams/" + slug(t.team),
    driver: "/drivers/" + slug(t.competitor.name),
    series: "/motorsport/" + slug(t.series),
    vehicle: vehicleUrl(t),
  };
}
