import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BuyingGuide, ProductFacts, ProductTags } from "../app/merchandise";
import { link, type Product } from "../lib/model";
import { publicPaths } from "../lib/seo";

test("Product filters, jacket comparisons and size guides in the HTML", async (t) => {
  process.env.TURN_DATA = mkdtempSync(join(tmpdir(), "jacketgrid-guides-"));
  const { seed } = await import("../scripts/seed");
  const { catalog, db } = await import("../lib/db");
  t.after(() => db.close());
  seed();
  const c = catalog();
  const pages = new Set(publicPaths(c));
  const product = (id: string) => c.products.find((p) => p.id === id)!;
  const props = (p: Product) => ({
    p,
    c,
    color: p.colors[0],
    cat: c.categories.find((cat) => cat.key === p.category)!,
    theme: c.themes.find((theme) => theme.key === p.theme)!,
  });
  const facts = (p: Product, size?: string) =>
    renderToStaticMarkup(createElement(ProductFacts, { ...props(p), size }));
  const tags = (p: Product) =>
    renderToStaticMarkup(createElement(ProductTags, props(p)));
  const guide = renderToStaticMarkup(createElement(BuyingGuide, { c }));
  function checkLinks(html: string) {
    for (const [, url] of html.matchAll(/href="(\/[^"]+)"/g)) {
      assert.ok(pages.has(url.split("#")[0]), url);
    }
  }
  for (const p of c.products) {
    const details = facts(p);
    checkLinks(tags(p));
    checkLinks(details);
    assert.ok(!details.includes('href="' + link(p) + '"'), p.slug);
  }
  checkLinks(guide);
  assert.match(
    tags(product("RCJ-AMG")),
    /<button(?=[^>]*name="tag")[^>]*value="Silver lettering"/,
  );
  assert.match(tags(product("RCJ-D-S010")), /href="\/motorsport\/nascar"/);
  assert.match(guide, /href="\/motorsport\/formula-1"/);
  assert.ok(guide.includes(link(product("RCJ-D-S002"))));
  // The McLaren chart gives full garment circumference. The leather chart
  // already has a flat width, and the column before it is body circumference.
  assert.match(facts(product("RCJ-D-S002")), /Size M example.*60 cm/);
  assert.match(facts(product("RCJ-D-S002"), "L"), /Size L.*62 cm/);
  assert.match(facts(product("T27-002"), "M"), /Size M.*56 cm/);
  assert.doesNotMatch(facts(product("T27-002"), "9XL"), /laid flat/);
  assert.doesNotMatch(facts(product("RCJ-D-V004")), /Size M example/);
});
