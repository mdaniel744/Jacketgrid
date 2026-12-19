import { createHash } from "node:crypto";
import { origin, uuid } from "./ecom-target.mjs";

export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export function idFor(store, kind, key) {
  const s = hash(JSON.stringify(["jacketgrid-v1", store, kind, key]));
  return [
    s.slice(0, 8),
    s.slice(8, 12),
    "4" + s.slice(13, 16),
    "a" + s.slice(17, 20),
    s.slice(20, 32),
  ].join("-");
}
export const rowId = (r) => r.product_id ?? r.id;
export const tables = [
  "brands",
  "categories",
  "product_families",
  "products",
  "product_seo",
];
export function unique(rows, key) {
  const m = new Map();
  for (const row of rows) {
    const k = key(row);
    if (!k || m.has(k)) throw Error("Duplicate or missing catalog identifier");
    m.set(k, row);
  }
  return m;
}

export function plan({ products, categories, themes }, store_id) {
  if (!uuid(store_id) || !products.length)
    throw Error("Missing store or catalog");
  /** @type {Record<string, Record<string, unknown>[]>} */
  const rows = Object.fromEntries(tables.map((t) => [t, []]));
  const id = (kind, key) => idFor(store_id, kind, key);
  const sources = new Map();
  function media(src) {
    if (!/^\/(?:(?:photos|catalog-images)\/)?[a-z0-9_-]+\.webp$/i.test(src))
      throw Error("Unexpected photo path");
    const path = store_id + "/jacketgrid" + src;
    sources.set(path, src);
    return origin + "/storage/v1/object/public/store-images/" + path;
  }
  const categoryByKey = unique(categories, (c) => c.key);
  const themeByKey = unique(themes, (t) => t.key);
  const brand = {
    store_id,
    id: id("brands", "originals"),
    name: "JacketGrid",
    slug: "jacketgrid",
    short_description: "The JacketGrid Originals collection.",
  };
  const placed = new Set();
  function category(key, name, slug, photo, parent_id = null) {
    const cat = id("categories", key);
    if (!placed.has(cat)) {
      rows.categories.push({
        store_id,
        id: cat,
        name,
        slug,
        parent_id,
        image_url: photo,
        display_order: placed.size,
      });
      placed.add(cat);
    }
    return cat;
  }
  for (const p of products) {
    if (!p.variants.length || !/^[a-z0-9-]+$/.test(p.slug))
      throw Error("Invalid family " + p.id);
    const main = categoryByKey.get(p.category),
      theme = themeByKey.get(p.theme);
    if (!main || !theme) throw Error("Missing navigation for " + p.id);
    const images = [
      ...new Set(
        p.colors.flatMap((color) => p.media[color].map((s) => media(s.src))),
      ),
    ];
    const group = main.department.toLowerCase().replaceAll(" ", "-");
    const parent = category(
      "group:" + group,
      main.department,
      group,
      images[0],
    );
    const category_id = category(
      main.key,
      main.name,
      main.slug,
      images[0],
      parent,
    );
    const family_id = id("family", p.id);
    const common = {
      store_id,
      category_id,
      description: p.description,
      short_description: p.intro,
      status: p.status === "published" ? "active" : "draft",
    };
    rows.product_families.push({
      ...common,
      id: family_id,
      name: p.name,
      slug: p.slug,
      images,
    });
    const original = p.id.startsWith("T27-");
    if (original && !rows.brands.length) rows.brands.push(brand);
    for (const v of p.variants) {
      if (
        !/^[A-Za-z0-9-]+$/.test(v.sku) ||
        !Number.isSafeInteger(v.stock) ||
        v.stock < 0 ||
        !Number.isSafeInteger(v.priceCents) ||
        v.priceCents <= 0 ||
        v.starts ||
        v.ends ||
        (v.compareAtCents != null &&
          (!Number.isSafeInteger(v.compareAtCents) ||
            v.compareAtCents <= v.priceCents))
      )
        throw Error("Review stock or scheduled price for " + v.sku);
      const idProduct = id("sku", v.sku);
      const shots = [
        ...new Map(p.media[v.color].map((s) => [s.src, s])).values(),
      ];
      const photos = shots.map((s) => media(s.src));
      if (!photos.length) throw Error("Missing photos for " + v.sku);
      const label = [v.color === "As shown" ? "" : v.color, v.size]
        .filter(Boolean)
        .join(" / ");
      const name = [p.name, label].filter(Boolean).join(" · ");
      const slug = p.slug + "-" + v.sku.toLowerCase();
      if (name.length > 200 || slug.length > 200)
        throw Error("Long listing for " + v.sku);
      // A graphic or vehicle marque is not proof of garment manufacturer.
      const attributes = {
        Color: v.color,
        Size: v.size,
        Series: theme.series,
        Design: theme.team,
        ...(theme.make ? { Make: theme.make } : {}),
        ...(p.fit ? { Fit: p.fit } : {}),
        ...(p.material && p.material !== "Not specified"
          ? { Material: p.material }
          : {}),
        Embroidery: p.personalizable ? "Available" : "Unavailable",
      };
      rows.products.push({
        ...common,
        id: idProduct,
        family_id,
        slug,
        sku: v.sku,
        name,
        attributes,
        brand: original ? brand.name : null,
        brand_id: original ? brand.id : null,
        currency: "USD",
        price: (v.compareAtCents ?? v.priceCents) / 100,
        sale_price: v.compareAtCents ? v.priceCents / 100 : null,
        stock_quantity: v.stock,
        condition: "new",
        google_sync_status: "not_synced",
        meta_title: [p.seo, label].filter(Boolean).join(" · "),
        meta_description: p.meta,
        images: photos,
        image_titles: shots.map((s) => s.title || p.name),
        image_alts: shots.map((s) => s.alt || p.name),
        image_descriptions: shots.map((s) => s.description || s.alt || p.intro),
      });
      rows.product_seo.push({
        store_id,
        product_id: idProduct,
        settings: {
          product_tags: [...new Set(p.tags || [])].slice(0, 30),
          focus_keyphrase: (p.focusKeyphrase || p.name).slice(0, 120),
          canonical_path: "/products/" + p.slug,
          search_visibility: "default",
          social_title: name,
          social_description: p.meta,
          social_image: photos[0],
          locale: "en",
        },
      });
    }
  }
  for (const t of tables) {
    unique(rows[t], rowId);
    if (t !== "product_seo") unique(rows[t], (r) => r.slug.toLowerCase());
  }
  unique(rows.products, (r) => r.sku.toLowerCase());
  return { rows, sources };
}

export function pending(rows, existing, store) {
  /** @type {Record<string, Record<string, unknown>[]>} */
  const additions = {};
  for (const t of tables) {
    const found = unique(existing[t], rowId);
    const natural = new Map();
    for (const r of existing[t]) {
      if (r.store_id !== store) throw Error("Scope mismatch");
      for (const k of ["sku", "slug"])
        if (r[k]) natural.set(k + ":" + r[k].toLowerCase(), rowId(r));
    }
    additions[t] = rows[t].filter((r) => {
      if (r.store_id !== store || !uuid(rowId(r)))
        throw Error("Invalid destination");
      const old = found.get(rowId(r));
      for (const k of ["sku", "slug"]) {
        const used = r[k] && natural.get(k + ":" + r[k].toLowerCase());
        if (used && used !== rowId(r))
          throw Error("Conflicting " + t + " " + k);
      }
      if (old && (r.sku !== old.sku || r.family_id !== old.family_id))
        throw Error("SKU identity changed");
      return !old;
    });
  }
  return additions;
}
