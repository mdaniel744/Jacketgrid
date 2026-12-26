// Runs with JacketGrid's SQLite access and *without* any ECOM credentials.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { idFor, unique, hash } from "./ecom-catalog.mjs";
import { uuid } from "./ecom-target.mjs";

export function exportCatalog(db) {
  const docs = (kind) =>
    db
      .prepare("SELECT data FROM documents WHERE kind=? ORDER BY rowid")
      .all(kind)
      .map((r) => JSON.parse(r.data));
  const domain = JSON.parse(
    db
      .prepare("SELECT data FROM documents WHERE kind='config' AND id='store'")
      .get().data,
  ).domain;
  if (domain !== "https://jacketgrid.com") throw Error("Wrong storefront");
  const vs = db
    .prepare(
      "SELECT product,sku,color,size,stock,price priceCents,compare compareAtCents,starts,ends FROM variants ORDER BY rowid",
    )
    .all();
  const products = db
    .prepare(
      "SELECT id,data FROM products WHERE status='published' ORDER BY rowid",
    )
    .all()
    .map(({ id, data }) => ({
      ...JSON.parse(data),
      variants: vs.filter((v) => v.product === id),
    }));
  return { products, categories: docs("category"), themes: docs("theme") };
}

function cents(value) {
  if (!Number.isFinite(value) || value <= 0) return;
  const price = Math.round(value * 100);
  if (
    Number.isSafeInteger(price) &&
    price > 0 &&
    Math.abs(price - value * 100) < 0.00001
  )
    return price;
}

// This operation runs in a single write transaction, serialized with checkout.
export function applyOffers(db, snapshot) {
  const { store, products, families, manifest } = snapshot;
  if (
    !uuid(store) ||
    [...products, ...families].some((r) => r.store_id !== store)
  )
    throw Error("Tenant mismatch");
  const getDoc = db.prepare("SELECT data FROM documents WHERE kind=? AND id=?");
  if (
    JSON.parse(getDoc.get("config", "store").data).domain !==
    "https://jacketgrid.com"
  )
    throw Error("Wrong storefront");
  const previous = JSON.parse(getDoc.get("ecom", "binding")?.data || "null");
  if (previous && (previous.store !== store || previous.manifest !== manifest))
    throw Error("Invalid ECOM binding");
  const known = db
    .prepare(
      "SELECT product,sku,stock,price,compare FROM variants ORDER BY sku",
    )
    .all();
  const ids = known.map((v) => idFor(store, "sku", v.sku));
  if (hash(JSON.stringify([...ids].sort())) !== manifest)
    throw Error("Local SKU set changed. Review the binding.");
  const byId = unique(products, (r) => r.id);
  const groups = unique(families, (r) => r.id);
  const marker =
    previous?.marker ??
    db
      .prepare("SELECT coalesce(max(id),0) n FROM ledger WHERE type='stock'")
      .get().n;
  const deltas = new Map(
    db
      .prepare(
        "SELECT ref,sum(json_extract(data,'$.delta')) qty FROM ledger WHERE type='stock' AND id>? GROUP BY ref",
      )
      .all(marker)
      .map((d) => [d.ref, d.qty]),
  );
  const update = db.prepare(
    "UPDATE variants SET price=?,compare=?,stock=?,starts=NULL,ends=NULL WHERE sku=?",
  );
  const visible = {},
    offsets = { ...previous?.offsets };
  let changed = 0,
    soldOut = 0;
  for (const [i, v] of known.entries()) {
    const r = byId.get(ids[i]);
    const family = idFor(store, "family", v.product);
    if (
      !r ||
      r.sku !== v.sku ||
      r.family_id !== family ||
      groups.get(family)?.status !== "active" ||
      r.status !== "active" ||
      r.currency !== "USD" ||
      !Number.isSafeInteger(r.stock_quantity) ||
      r.stock_quantity < 0 ||
      !/^[a-z0-9-]{1,200}$/.test(r.slug)
    )
      continue;
    const regular = cents(r.price),
      sale = cents(r.sale_price);
    if (!regular || (r.sale_price !== null && (!sale || sale >= regular)))
      continue;
    // Account for orders between export and activation, then only count later
    // local sales/cancellations once against the stock supplied by ECOM.
    if (!previous && v.stock < r.stock_quantity)
      offsets[v.sku] = v.stock - r.stock_quantity;
    const qty = Math.max(
      0,
      r.stock_quantity + (offsets[v.sku] || 0) + (deltas.get(v.sku) || 0),
    );
    const price = sale || regular,
      compare = sale ? regular : null;
    if (price !== v.price || compare !== v.compare || v.stock !== qty) {
      update.run(price, compare, qty, v.sku);
      changed++;
    }
    visible[v.sku] = r.slug;
    if (qty === 0) soldOut++;
  }
  if (!previous && Object.keys(visible).length !== known.length)
    throw Error("Incomplete initial activation");
  if (new Set(Object.values(visible)).size !== Object.keys(visible).length)
    throw Error("Ambiguous SKU links");
  const put = db.prepare(
    "INSERT OR REPLACE INTO documents(kind,id,data) VALUES('ecom',?,?)",
  );
  if (snapshot.allocation && !getDoc.get("config", "confirmedOffers")) {
    const designs = [...new Set(known.map((v) => v.product))];
    if (designs.length !== 205 || known.length !== 1341)
      throw Error("Unexpected catalog size");
    db.prepare(
      "INSERT OR IGNORE INTO documents(kind,id,data) VALUES('config','confirmedOffers',?)",
    ).run(JSON.stringify(designs));
  }
  if (!previous)
    put.run("binding", JSON.stringify({ store, manifest, marker, offsets }));
  const serialized = JSON.stringify(visible);
  if (getDoc.get("ecom", "offers")?.data !== serialized)
    put.run("offers", serialized);
  return { visible: Object.keys(visible).length, changed, soldOut };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  process.argv[2] === "apply"
) {
  const snapshot = JSON.parse(readFileSync(0, "utf8"));
  const db = new DatabaseSync("/var/lib/jacketgrid/turn.sqlite");
  db.exec("PRAGMA busy_timeout=10000; BEGIN IMMEDIATE");
  try {
    const result = applyOffers(db, snapshot);
    db.exec("COMMIT");
    console.log("ECOM refresh OK", result);
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  } finally {
    db.close();
  }
} else if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const db = new DatabaseSync("/var/lib/jacketgrid/turn.sqlite", {
    readOnly: true,
  });
  db.exec("PRAGMA busy_timeout=10000; BEGIN");
  const data = exportCatalog(db);
  db.exec("COMMIT");
  db.close();
  process.stdout.write(JSON.stringify(data));
}
