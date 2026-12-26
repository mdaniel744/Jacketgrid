import { validCatalogPhoto } from "./catalogPhotos";
import { hasSampleDetails } from "./policies";
import fs from "node:fs";
import { directory } from "./db";
import { z } from "zod";
import { get, put, log, save, catalog, doc, run } from "./db";
import { changeOrder, confirmPayment, referenceSchema } from "./commerce";
import {
  slug,
  type Product,
  type Service,
  type Inquiry,
  type Review,
} from "./model";
const text = z.string().trim().min(1).max(250),
  arr = z.array(text).max(80),
  id = z
    .string()
    .regex(/^[\w-]+$/)
    .max(120),
  cash = z.number().int().min(0).max(10000000);
const image = z
  .string()
  .regex(/^\/(photos\/[\w-]+\.webp|media\/[\w-]+\.webp|[\w-]+\.webp)$/);
const verifiedImage = image.refine(
  (src) =>
    fs.existsSync(
      src.startsWith("/media/")
        ? directory + "/" + src.slice(7)
        : "public" + src,
    ),
  "Image is missing",
);
const plain = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(/^[^<>\p{Cc}]+$/u, "Use plain, single-line text.");
const productTags = z
  .array(
    plain(64)
      .refine((tag) => !tag.includes(","), "Use one phrase per tag.")
      .transform((tag) => tag.replace(/\s+/gu, " ")),
  )
  .max(24)
  .refine(
    (tags) =>
      new Set(tags.map((tag) => tag.toLowerCase())).size === tags.length,
    "Each tag must be unique.",
  );
const photo = z.object({
  src: z.union([
    verifiedImage,
    z.string().refine(validCatalogPhoto, "Unrecognized catalog photo"),
  ]),
  alt: plain(250),
  view: plain(40).optional(),
  title: plain(250).optional(),
  description: plain(500).optional(),
});
const variant = z
  .object({
    sku: id,
    color: text,
    size: text,
    stock: cash,
    priceCents: cash.positive(),
    compareAtCents: cash.positive().nullable(),
    starts: z.iso.date().nullish(),
    ends: z.iso.date().nullish(),
  })
  .refine(
    (v) =>
      (!v.compareAtCents || v.compareAtCents > v.priceCents) &&
      (!v.starts || !v.ends || v.starts <= v.ends),
  );
const design = z.object({
  id,
  slug: id,
  name: text,
  category: id,
  theme: id,
  material: text,
  fit: text.optional(),
  format: text.optional(),
  description: z.string().min(5).max(4000),
  care: text,
  pockets: z.string().max(250),
  intro: text,
  seo: text,
  meta: text,
  focusKeyphrase: plain(120).or(z.literal("")).optional(),
  tags: productTags.optional(),
  personalizable: z.boolean(),
  collections: arr,
  colors: arr.min(1),
  variants: z.array(variant).min(1).max(300),
  media: z.record(text, z.array(photo).min(1).max(12)),
  chart: z.array(z.array(z.number().positive()).length(5)).max(24),
  unverified: z.boolean(),
  status: z.enum(["draft", "published", "archived"]),
});
const schemas = {
  store: z
    .object({
      brand: text,
      logo: text,
      legal: text,
      contact: z.email(),
      phone: text.regex(/^[+() .0-9-]{7,32}$/),
      address: text,
      shipsFrom: text,
      supportHours: text.or(z.literal("")),
      profileConfirmed: z.boolean(),
      refundDays: cash.positive().max(90),
      mailDays: cash.positive().max(180),
      domain: z.url().regex(/^https?:\/\//),
      zone: text,
      locale: text,
      currency: z.literal("USD"),
      accent: z.string().regex(/^#[0-9a-f]{6}$/i),
      threshold: cash,
      standard: cash,
      express: cash,
      embroidery: cash,
      returnDays: cash.positive(),
      hero: text,
      heroLink: id,
      heroImage: verifiedImage,
      banner: text,
      edit: arr,
      home: arr,
      nav: arr,
      tax: cash.max(10000),
      taxConfigured: z.boolean(),
    })
    .refine(
      (v) => !v.profileConfirmed || !hasSampleDetails(v),
      "Replace all sample business details before confirming.",
    )
    .refine((v) => {
      try {
        new Intl.DateTimeFormat(v.locale, { timeZone: v.zone });
        return true;
      } catch {
        return false;
      }
    }),
  theme: z.object({
    key: id,
    series: text,
    team: text,
    competitor: z.object({
      name: text.or(z.literal("")),
      number: cash,
      alias: text.or(z.literal("")),
    }),
    make: text,
    model: text,
    motif: text,
  }),
  policies: z.record(id, z.string().trim().min(5).max(6000)),
  collections: z.record(id, text),
  coupon: z.object({
    code: id,
    percent: cash.max(100).positive(),
    enabled: z.boolean(),
  }),
  rules: z.object({
    threads: arr.min(1),
    placements: z.record(id, arr),
    days: cash.max(30),
  }),
};
export function manage(actor: string, input: Record<string, unknown>) {
  const kind = text.parse(input.kind),
    key = id.parse(input.id),
    v = input.value;
  if (kind === "product") {
    const p = design.parse(v) as Product,
      c = catalog(true),
      old = c.products.find((x) => x.id === p.id),
      source = z
        .string()
        .max(800)
        .parse(input.source ?? ""),
      reason = text.parse(input.reason);
    // Preserve the source mapping and garment chart when saving product or
    // stock edits. Only the seed can attach a new source record.
    if (old?.drop) {
      p.drop = old.drop;
      if (p.theme !== old.theme)
        throw Error("Keep the original sourcing reference.");
      if (
        !p.unverified &&
        (!source.trim() || source.trim().startsWith("Research "))
      )
        throw Error(
          "Replace the research note with a verified authorization reference.",
        );
    }
    if (
      !old?.drop &&
      (/^T27-0[0-9]{2}$/.test(p.id) ||
        /^RC[JA]-/.test(p.id) ||
        /^RC[JA]-/.test(p.theme)) &&
      !p.unverified
    )
      throw Error(
        "Seeded designs always remain samples. Create an authorized original instead.",
      );
    if (
      p.slug !== slug(p.slug) ||
      p.id !== key ||
      !c.categories.some((x) => x.key === p.category) ||
      !c.themes.some((x) => x.key === p.theme) ||
      (!p.unverified && !source)
    )
      throw Error("Check slug, category, team and authorization reference.");
    if (c.products.some((x) => x.id !== p.id && x.slug === p.slug))
      throw Error("That slug is already used.");
    if (old && input.revision !== JSON.stringify(old))
      throw Error("Product changed. Refresh first.");
    // Stock-only edits from older clients omit these fields. A front view and
    // a separate detail crop may use the same file, so match each only once.
    p.tags ??= old?.tags ?? [];
    p.focusKeyphrase ??= old?.focusKeyphrase;
    for (const [color, shots] of Object.entries(p.media)) {
      const previous = [...(old?.media[color] || [])];
      shots.forEach((shot, i) => {
        const index = previous.findIndex((item) => item.src === shot.src);
        const prior = index >= 0 ? previous.splice(index, 1)[0] : undefined;
        shot.view ??=
          prior?.view ||
          (i && shot.src === shots[0].src ? "Detail" : "View " + (i + 1));
        shot.title ??=
          prior?.title || [p.name, color, shot.view].join(" · ").slice(0, 250);
        shot.description ??= prior?.description || shot.alt;
      });
    }
    if (
      new Set(p.variants.map((x) => x.sku)).size !== p.variants.length ||
      old?.variants.some((x) => !p.variants.some((v) => v.sku === x.sku))
    )
      throw Error(
        "Keep existing SKUs and use unique values. Set discontinued sizes to zero.",
      );
    if (old && p.id !== old.id) throw Error("The product ID cannot change.");
    if (
      p.colors.some(
        (x) => !p.media[x] || !p.variants.some((v) => v.color === x),
      ) ||
      p.variants.some((x) => !p.colors.includes(x.color))
    )
      throw Error("Each color needs media and a variant.");
    if (old && old.slug !== p.slug) put("redirect", old.slug, p.id);
    for (const variant of p.variants) {
      const delta =
        variant.stock -
        (old?.variants.find((x) => x.sku === variant.sku)?.stock || 0);
      if (delta) log("stock", actor, variant.sku, { delta, reason });
    }
    save(p, old && input.source == null ? undefined : source);
  } else if (kind === "invoiceSent") {
    const changed = run(
      "UPDATE invoice_mail SET status='sent', sent_at=CURRENT_TIMESTAMP WHERE order_id=? AND status='pending' AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status='Awaiting payment' AND json_extract(snapshot,'$.paymentMethod')='bank_transfer')",
      key,
      key,
    );
    if (!changed.changes)
      throw Error("The invoice is no longer pending. Refresh the order.");
  } else if (kind === "confirmPayment") {
    const receipt = z.strictObject({ reference: referenceSchema }).parse(v);
    confirmPayment(key, actor, receipt.reference);
  } else if (kind === "order") {
    const o = z
      .object({
        status: z.enum([
          "Shipped",
          "Delivered",
          "Cancelled",
          "Exchanged",
          "Refunded",
        ]),
        tracking: z.string().trim().max(140),
        restock: z.boolean(),
        reference: referenceSchema.optional(),
      })
      .parse(v);
    if (o.status === "Shipped" && !o.tracking)
      throw Error(
        "Enter the carrier tracking number before marking this order shipped.",
      );
    if (o.status === "Refunded" && !o.reference)
      throw Error("Enter the external refund reference.");
    changeOrder(key, o.status, actor, o.tracking, o.restock, o.reference);
  } else if (kind === "service" || kind === "inquiry" || kind === "review") {
    const old = doc<Review | Service | Inquiry | null>(kind, key, null);
    if (!old) throw Error("Record not found");
    if ("approved" in old) old.approved = z.boolean().parse(v);
    else
      old.status = z
        .enum(["Open", "In review", "Approved", "Declined", "Closed"])
        .parse(v);
    put(kind, key, old);
  } else if (Object.hasOwn(schemas, kind)) {
    const value = schemas[kind as keyof typeof schemas].parse(v);
    if (kind === "theme" || kind === "coupon") {
      if (
        ("key" in value ? value.key : "code" in value ? value.code : "") !== key
      )
        throw Error("Identifier does not match.");
      put(kind, key, value);
    } else put("config", kind, value);
  } else throw Error("Unknown editor");
  log("admin", actor, key, { kind });
}
