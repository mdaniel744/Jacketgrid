import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cardLink, link, optionsFor } from "../lib/model";
import { browseCatalog } from "../lib/browse";
import { routes, shopPath, match } from "../lib/shop";
import { publicPaths } from "../lib/seo";
import { collectionGuide } from "../lib/collectionEditorial";

test("Product discovery, redirects and the compact browsing catalog", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "jg-discovery-"));
  process.env.TURN_DATA = dir;
  const { seed } = await import("../scripts/seed");
  const { db, catalog } = await import("../lib/db");
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  seed();
  const c = catalog(),
    slim = browseCatalog(c),
    paths = new Set(publicPaths(c));
  assert.deepEqual(publicPaths(slim), publicPaths(c));
  assert(JSON.stringify(slim).length < JSON.stringify(c).length * 0.7);
  for (const p of c.products) {
    assert(paths.has(link(p)));
    assert.equal(cardLink(p, p.colors[0]), link(p));
    for (const v of p.variants) {
      const dest = cardLink(p, v.color, v.size);
      const selected = optionsFor(
        p,
        new URL(dest, "https://jacketgrid.com").searchParams,
      );
      assert.equal(selected.color, v.color);
      assert.equal(selected.size, v.size);
    }
    assert(p.description && p.intro);
  }
  for (const r of Object.values(routes(c))) {
    const target = shopPath(c, r.path);
    assert.equal(target, shopPath(slim, r.path));
    assert(paths.has(target), target);
    assert.equal(paths.has(r.path), !r.target);
    assert.deepEqual(
      collectionGuide(r.path, routes(c)),
      collectionGuide(r.path, routes(slim)),
    );
    if (r.target?.startsWith("/products/")) {
      assert.equal(r.products.length, 1);
      assert.equal(link(r.products[0]), r.target);
    } else if (r.target) {
      const ids = (path: string) =>
        routes(c)
          [path].products.map((p) => p.id)
          .sort();
      assert.deepEqual(ids(r.path), ids(r.target));
    }
  }
  for (const query of [
    "q=bmw",
    "q=petronas",
    "color=Red&size=M",
    "q=27",
    "tag=Silver+lettering",
    "q=team+shirt",
  ]) {
    const results = (store: typeof c) =>
      match(store.products, store, new URLSearchParams(query)).rows.map((x) => [
        x.p.id,
        x.v.sku,
        x.size,
      ]);
    assert.deepEqual(results(slim), results(c));
  }
  assert.equal(
    shopPath(c, "/jackets/nascar-style-jackets"),
    "/motorsport/nascar",
  );
  assert.equal(
    shopPath(c, "/motorsport/team-apparel"),
    "/collections/team-shirts",
  );
  assert(paths.has("/collections/originals-picks"));
  assert(paths.has("/collections/trackside-layers"));
  assert(paths.has("/vehicles/kawasaki/monster"));
  assert(paths.has("/vehicles/racing-bulls/2025-team-polo"));
});
