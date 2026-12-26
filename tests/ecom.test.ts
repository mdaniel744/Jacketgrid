import baseline from "../data/catalog.json";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.TURN_DATA = mkdtempSync(join(tmpdir(), "jacketgrid-ecom-"));
test("JacketGrid ECOM isolation, stable import and live offer refresh", async () => {
  const { db, catalog, tx, run, log } = await import("../lib/db");
  const { seed } = await import("../scripts/seed");
  const { plan, pending, hash } = await import("../deploy/ecom-catalog.mjs");
  const { applyOffers, exportCatalog } =
    await import("../deploy/ecom-local.mjs");
  const { target } = await import("../deploy/ecom-target.mjs");
  const store = "11111111-1111-4111-8111-111111111111";
  const tenant = {
    id: store,
    domain: "jacketgrid.com",
    name: "JacketGrid",
    owner_user_id: "user_test",
  };
  const fake = (stores: object[], owners: object[] = []) => ({
    rest: async (table: string) => (table === "stores" ? stores : owners),
  });
  await assert.rejects(target(fake([tenant, tenant]), store));
  await assert.rejects(target(fake([tenant]), store));
  await assert.rejects(
    target(
      fake(
        [{ ...tenant, domain: "jacketgrid.com.invalid" }],
        [{ store_id: store }],
      ),
      store,
    ),
  );
  seed();
  assert.throws(() => exportCatalog(db), /Wrong storefront/);
  run(
    "UPDATE documents SET data=json_set(data,'$.domain','https://jacketgrid.com') WHERE kind='config' AND id='store'",
  );
  const data = exportCatalog(db),
    { rows, sources } = plan(data, store);
  assert.deepEqual(Object.keys(data).sort(), [
    "categories",
    "products",
    "themes",
  ]);
  assert.equal(rows.products.length, 1341);
  assert.equal(rows.product_families.length, 205);
  assert.equal(rows.product_seo.length, 1341);
  assert.equal(sources.size, 708);
  assert.equal(pending(rows, rows, store).products.length, 0);
  const first = rows.products[0];
  assert.equal(typeof first.sku, "string");
  const sku = String(first.sku);
  const manifest = hash(JSON.stringify(rows.products.map((r) => r.id).sort()));
  const snapshot = {
    store,
    manifest,
    products: rows.products,
    families: rows.product_families,
  };
  const { allocationPlan, applyAllocation } =
    await import("../deploy/ecom-allocation.mjs");
  const old = structuredClone(snapshot);
  for (const product of baseline.products)
    for (const v of product.variants) {
      const row = old.products.find((p) => p.sku === v.sku)!;
      row.stock_quantity = v.stock;
      if (v.compareAtCents) {
        row.price = v.compareAtCents / 100;
        row.sale_price = v.priceCents / 100;
      }
    }
  const changes = allocationPlan(old, baseline);
  assert.equal(old.products.filter((p) => p.sale_price !== null).length, 84);
  const changed = structuredClone(old);
  changed.products[0].stock_quantity = 999;
  assert.throws(() => allocationPlan(changed, baseline), /Review/);
  await applyAllocation(
    {
      rest: async (
        table: string,
        params: Record<string, string>,
        method: string,
        values: object,
      ) => {
        assert.equal(table, "products");
        assert.equal(method, "PATCH");
        assert.equal(params.store_id, "eq." + store);
        return old.products
          .filter((p) => params.id.includes(String(p.id)))
          .map((p) => Object.assign(p, values));
      },
    },
    store,
    changes,
  );
  assert.deepEqual(old.products, rows.products);
  assert.equal(allocationPlan(old, baseline).length, 0);
  run("DELETE FROM documents WHERE kind='config' AND id='confirmedOffers'");
  const refresh = () =>
    tx(() => applyOffers(db, { ...snapshot, allocation: true }));
  assert.deepEqual(refresh(), { visible: 1341, changed: 0, soldOut: 0 });
  assert(catalog().products.every((p) => p.offerConfirmed));
  const offer = () =>
    catalog()
      .products.flatMap((p) => p.variants)
      .find((v) => v.sku === first.sku);
  assert.equal(offer()?.ecomSlug, first.slug);
  run("UPDATE variants SET stock=stock-1 WHERE sku=?", sku);
  log("stock", "test", sku, { delta: -1 });
  first.price = 108.19;
  first.sale_price = 100.11;
  first.stock_quantity = 12;
  refresh();
  assert.equal(offer()?.priceCents, 10011);
  assert.equal(offer()?.compareAtCents, 10819);
  assert.equal(offer()?.stock, 11);
  assert.equal(refresh().changed, 0);
  first.status = "draft";
  refresh();
  assert.equal(offer(), undefined);
  first.status = "active";
  first.currency = "EUR";
  refresh();
  assert.equal(offer(), undefined);
  first.currency = "USD";
  first.store_id = "22222222-2222-4222-8222-222222222222";
  assert.throws(refresh, /Tenant mismatch/);
  assert.throws(() => pending(rows, rows, store), /Scope mismatch/);
  first.store_id = store;
  first.stock_quantity = 0;
  refresh();
  assert.equal(offer()?.stock, 0);
  assert.equal(catalog(true).products.length, 205);
  db.close();
});
