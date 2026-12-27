import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { collectionGuide } from "../lib/collectionEditorial";
import { link, motorPath } from "../lib/model";
import { routes } from "../lib/shop";

test("Collection guides link to current products and compare listed measurements", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "jg-guides-"));
  process.env.TURN_DATA = directory;
  const { catalog, db } = await import("../lib/db");
  t.after(() => {
    db.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const { seed } = await import("../scripts/seed");
  seed();
  const c = catalog();
  const pages = routes(c);
  const headings = new Set<string>();
  for (const route of Object.values(pages)) {
    const guide = collectionGuide(route.path, pages);
    if (!guide) continue;
    assert(!headings.has(guide.heading));
    headings.add(guide.heading);
    const targets = guide.links.map((item) => item.href);
    assert.equal(new Set(targets).size, targets.length);
    assert(targets.some((href) => !!pages[href]));
    for (const href of targets) {
      assert.notEqual(href, route.path);
      assert(!href.includes("?"));
      assert(!pages[href]?.target, href);
      assert(pages[href] || route.products.some((p) => link(p) === href), href);
    }
  }
  for (const path of [
    "/jackets",
    "/motorsport/formula-1",
    "/motorsport/nascar",
    "/collections/originals-picks",
    "/collections/trackside-layers",
    motorPath + "/bmw",
    motorPath + "/mercedes-benz",
    motorPath + "/red-bull",
  ]) {
    assert(collectionGuide(path, pages), path);
  }
  const team = "/jackets/vintage-team-jackets";
  const vintage = "/jackets/vintage-racing-jackets";
  for (const [from, to] of [
    [team, vintage],
    [vintage, team],
  ]) {
    assert(collectionGuide(from, pages)?.links.some((l) => l.href === to));
  }

  const ferrari = motorPath + "/ferrari";
  const guide = () => collectionGuide(ferrari, pages);
  const jacket = pages[ferrari].products.find((p) => p.id === "RCJ-D-S001")!;
  const medium = jacket.drop!.measurements.find((m) => m.size === "M")!;
  medium.chest = 121;
  jacket.slug = "new-pink-jacket";
  assert.match(guide()!.text, /121 cm/);
  assert(guide()!.links.some((l) => l.href === link(jacket)));
  jacket.variants = jacket.variants.filter((v) => v.size !== "M");
  assert(!guide()!.text.includes("size M"));
  const reduced = {
    ...c,
    products: c.products.filter((p) => p.id !== jacket.id),
  };
  assert.equal(collectionGuide(ferrari, routes(reduced)), undefined);
});
