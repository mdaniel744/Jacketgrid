import { storeSettings, publicSettings, storePolicies } from "./policies";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { sqliteTable, text, SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { eq, and, sql, type SQL } from "drizzle-orm";
import type {
  Product,
  Catalog,
  Theme,
  Category,
  Variant,
  Order,
  Settings,
  Rules,
} from "./model";
if (process.argv[1]?.endsWith(".ts") && fs.existsSync(".env.local"))
  process.loadEnvFile(".env.local");
export const directory = path.resolve(process.env.TURN_DATA || ".store");
fs.mkdirSync(directory, { recursive: true });
const file = path.join(directory, "turn.sqlite");
export const db = new DatabaseSync(file);
db.exec(
  "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;",
);
export const all = <T>(q: string, ...params: SQLInputValue[]) =>
  db
    .prepare(q)
    .all(...params)
    .map((row) => ({ ...row })) as T[];
export const get = <T>(q: string, ...params: SQLInputValue[]) => {
  const row = db.prepare(q).get(...params);
  return row ? ({ ...row } as T) : undefined;
};
export const run = (q: string, ...params: SQLInputValue[]) =>
  db.prepare(q).run(...params);
export function tx<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const x = fn();
    db.exec("COMMIT");
    return x;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export const uid = () => randomBytes(18).toString("base64url");
export const json = JSON.stringify;
export function secret() {
  const f = path.join(directory, "key");
  if (process.env.TURN_SECRET && process.env.TURN_SECRET.length >= 32)
    return process.env.TURN_SECRET;
  if (!fs.existsSync(f))
    try {
      fs.writeFileSync(f, uid() + uid(), { flag: "wx", mode: 0o600 });
    } catch {}
  return fs.readFileSync(f, "utf8");
}
// Use Drizzle's SQLite dialect to bind typed document queries to the synchronous Node driver.
const docs = sqliteTable("documents", {
  kind: text().notNull(),
  id: text().notNull(),
  data: text().notNull(),
});
const dialect = new SQLiteSyncDialect();
function read<T>(where: SQL) {
  const q = dialect.sqlToQuery(
    sql`select ${docs.data} from ${docs} where ${where} order by rowid`,
  );
  return all<{ data: string }>(q.sql, ...(q.params as SQLInputValue[])).map(
    (x) => JSON.parse(x.data) as T,
  );
}
export function doc<T>(kind: string, id: string, fallback: T): T {
  return read<T>(and(eq(docs.kind, kind), eq(docs.id, id))!)[0] ?? fallback;
}
export function list<T>(kind: string) {
  return read<T>(eq(docs.kind, kind));
}
export const put = (kind: string, id: string, data: unknown, ignore = false) =>
  run(
    "INSERT OR " +
      (ignore ? "IGNORE" : "REPLACE") +
      " INTO documents VALUES(?,?,?)",
    kind,
    id,
    json(data),
  );
export const log = (
  type: string,
  actor: string,
  ref: string,
  data: unknown = {},
) =>
  run(
    "INSERT INTO ledger(type,actor,ref,data) VALUES(?,?,?,?)",
    type,
    actor,
    ref,
    json(data),
  );
// Older catalogs called the listing verification flag "demo". Never infer
// approval from a missing flag, including on records written by an older build.
export function readProduct(data: string): Product {
  const p: Product & { demo?: boolean } = JSON.parse(data);
  p.unverified ??= p.demo ?? true;
  delete p.demo;
  return p;
}
export function save(p: Product, source?: string) {
  const { variants, ...rest } = p;
  run(
    "INSERT INTO products(id,slug,status,data,source) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET slug=excluded.slug,status=excluded.status,data=excluded.data,source=coalesce(?,products.source)",
    p.id,
    p.slug,
    p.status,
    json(rest),
    source || "",
    source ?? null,
  );
  for (const v of variants) {
    const old = get<{ product: string }>(
      "SELECT product FROM variants WHERE sku=?",
      v.sku,
    );
    if (old && old.product !== p.id) throw Error("SKU is already in use.");
    run(
      "INSERT INTO variants VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(sku) DO UPDATE SET color=excluded.color,size=excluded.size,stock=excluded.stock,price=excluded.price,compare=excluded.compare,starts=excluded.starts,ends=excluded.ends",
      v.sku,
      p.id,
      v.color,
      v.size,
      v.stock,
      v.priceCents,
      v.compareAtCents,
      v.starts || null,
      v.ends || null,
    );
  }
}
export function catalog(admin = false): Catalog {
  const offers = admin
    ? null
    : doc<Record<string, string> | null>("ecom", "offers", null);
  const confirmedOffers = new Set(
    doc<string[]>("config", "confirmedOffers", []),
  );
  const vs = all<Variant & { product: string }>(
    "select sku,product,color,size,stock,price priceCents,compare compareAtCents,starts,ends from variants",
  );
  const byDesign = new Map<string, typeof vs>();
  for (const variant of vs) {
    if (offers) {
      if (!Object.hasOwn(offers, variant.sku)) continue;
      variant.ecomSlug = offers[variant.sku];
    }
    const list = byDesign.get(variant.product);
    if (list) list.push(variant);
    else byDesign.set(variant.product, [variant]);
  }
  const today = new Date().toISOString().slice(0, 10);
  const products = all<{ data: string }>(
    "select data from products" +
      (admin ? "" : " where status='published'") +
      " order by rowid",
  )
    .map((r) => {
      const p = readProduct(r.data);
      if (confirmedOffers.has(p.id)) p.offerConfirmed = true;
      p.variants = (byDesign.get(p.id) || []).map((v) =>
        !admin &&
        v.compareAtCents &&
        ((v.starts && v.starts > today) || (v.ends && v.ends < today))
          ? { ...v, priceCents: v.compareAtCents, compareAtCents: null }
          : v,
      );
      if (offers)
        p.colors = p.colors.filter((color) =>
          p.variants.some((variant) => variant.color === color),
        );
      return p;
    })
    .filter((p) => !offers || p.variants.length > 0);
  const settings = storeSettings(doc<Partial<Settings>>("config", "store", {}));
  return {
    products,
    categories: list<Category>("category"),
    themes: list<Theme>("theme"),
    settings: admin ? settings : publicSettings(settings),
    policies: storePolicies(doc("config", "policies", {})),
    collections: doc("config", "collections", {}),
    rules: doc<Rules>("config", "rules", {} as Rules),
  };
}
const orderQuery =
  "SELECT o.*, i.status invoiceStatus, i.sent_at invoiceSentAt, i.seller invoiceSeller, p.reference paymentReference, p.created paidAt, r.reference refundReference, r.created refundedAt FROM orders o LEFT JOIN invoice_mail i ON i.order_id=o.id LEFT JOIN settlements p ON p.order_id=o.id AND p.operation='payment' LEFT JOIN settlements r ON r.order_id=o.id AND r.operation='refund'";
type OrderRow = Omit<Order, "snapshot" | "invoiceSeller"> & {
  snapshot: string;
  invoiceSeller: string | null;
};
const parseOrder = (o: OrderRow): Order => ({
  ...o,
  snapshot: JSON.parse(o.snapshot),
  invoiceSeller: o.invoiceSeller ? JSON.parse(o.invoiceSeller) : undefined,
});
export function orderById(id: string) {
  const row = get<OrderRow>(orderQuery + " WHERE o.id=?", id);
  return row && parseOrder(row);
}
export function orders(owner?: string) {
  return all<OrderRow>(
    orderQuery +
      (owner !== undefined ? " WHERE o.owner=? " : "") +
      " ORDER BY o.rowid DESC",
    ...(owner !== undefined ? [owner] : []),
  ).map(parseOrder);
}
