import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { link, guidePath } from "../lib/model";
import { match, routes } from "../lib/shop";
import {
  businessSchema,
  merchantReady,
  productData,
  productShots,
  collectionData,
  listingInfo,
  sitemapEntries,
  publicPaths,
  feed,
} from "../lib/seo";

process.env.TURN_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "turn-seo-"));
test("Catalog SEO, images and editorial safeguards", async (t) => {
  const { seed } = await import("../scripts/seed");
  const { catalog, db, tx, run, doc, put } = await import("../lib/db");
  const { manage } = await import("../lib/admin");
  seed();
  const c = catalog(),
    ps = c.products;
  const photos = ps.flatMap((p) => Object.values(p.media).flat());
  await t.test(
    "Production discovery is independent of merchant approval",
    async () => {
      const { default: robots } = await import("../app/robots");
      const { default: sitemap } = await import("../app/sitemap");
      const original = doc("config", "store", c.settings);
      const before = process.env.ALLOW_INDEXING;
      const domain = "https://jacketgrid.com";
      try {
        process.env.ALLOW_INDEXING = "true";
        assert.deepEqual(robots().rules, { userAgent: "*", disallow: "/" });
        assert.deepEqual(sitemap(), []);
        put("config", "store", {
          ...original,
          domain,
          profileConfirmed: false,
        });
        const live = catalog();
        assert(live.products.some((p) => p.unverified));
        assert.equal(merchantReady(live), false);
        assert.equal(businessSchema(live), null);
        const { rules, sitemap: location } = robots();
        assert.equal(location, domain + "/sitemap.xml");
        assert(Array.isArray(rules));
        for (const userAgent of [
          "Googlebot",
          "Googlebot-Image",
          "Storebot-Google",
        ]) {
          assert.deepEqual(
            rules.filter((r) => r.userAgent === userAgent),
            [{ userAgent, allow: "/" }],
          );
        }
        const entries = new Map(sitemap().map((x) => [x.url, x.images]));
        for (const p of live.products) {
          const images = entries.get(domain + link(p));
          assert(images?.length, p.slug);
          assert.deepEqual(
            images,
            productShots(p).map((shot) => domain + shot.src),
          );
        }
        for (const path of [
          "/cart",
          "/checkout",
          "/account",
          "/admin",
          "/search",
          "/track",
        ])
          assert(!entries.has(domain + path));
        live.products[0].status = "draft";
        assert(!publicPaths(live).includes(link(live.products[0])));
        process.env.ALLOW_INDEXING = "false";
        assert.deepEqual(robots().rules, { userAgent: "*", disallow: "/" });
        assert.deepEqual(sitemap(), []);
      } finally {
        put("config", "store", original);
        if (before === undefined) delete process.env.ALLOW_INDEXING;
        else process.env.ALLOW_INDEXING = before;
      }
    },
  );
  await t.test(
    "Unique product copy, search intention, snippets and gallery metadata",
    () => {
      for (const field of [
        "name",
        "slug",
        "seo",
        "meta",
        "intro",
        "description",
        "focusKeyphrase",
      ] as const) {
        const values = ps.map((p) => p[field]?.trim());
        assert(values.every(Boolean), field);
        assert.equal(new Set(values).size, ps.length, field);
      }
      for (const p of ps) {
        assert(
          p.seo.length <= 55 && !p.seo.endsWith(" | " + c.settings.brand),
          p.id,
        );
        assert(p.meta.length >= 120 && p.meta.length <= 160, p.id);
        assert.notEqual(p.intro, p.meta);
        assert(p.tags && p.tags.length >= 5);
        assert.equal(
          new Set(p.tags.map((tag) => tag.toLowerCase())).size,
          p.tags.length,
        );
        const structured = productData(c, p);
        assert.equal(
          structured["@type"],
          p.variants.length > 1 ? "ProductGroup" : "Product",
        );
        assert.equal(structured.name, p.name);
        assert.equal(structured.url, c.settings.domain + link(p));
        assert.equal(structured.image.length, productShots(p).length);
        assert.deepEqual(structured.keywords, p.tags);
        if ("hasVariant" in structured) {
          assert.equal(structured.hasVariant.length, p.variants.length);
          for (const variant of structured.hasVariant) {
            assert.equal(
              variant.offers?.availability,
              "https://schema.org/InStock",
            );
            assert.equal(
              variant.offers?.price,
              (
                p.variants.find((v) => v.sku === variant.sku)!.priceCents / 100
              ).toFixed(2),
            );
            assert.equal(
              new URL(variant.url).searchParams.get("variant"),
              variant.sku,
            );
            assert.deepEqual(
              variant.image,
              productShots(p, variant.color).map(
                (i) => c.settings.domain + i.src,
              ),
            );
          }
        } else assert.equal(structured.offers?.priceCurrency, "USD");
      }
      const baseline = photos.filter(
        (x) => !x.src.startsWith("/catalog-images/"),
      );
      const sourced = photos.filter((x) =>
        x.src.startsWith("/catalog-images/"),
      );
      assert.equal(baseline.length, 312);
      assert.equal(new Set(baseline.map((x) => x.src)).size, 212);
      // Two shirts show the same four photos for both color choices.
      assert.equal(sourced.length, 496);
      assert.equal(new Set(sourced.map((x) => x.src)).size, 496);
      for (const field of ["alt", "title", "description"] as const) {
        assert(
          photos.every((x) => x[field]?.trim()),
          field,
        );
        assert.equal(
          new Set(photos.map((x) => x[field])).size,
          photos.length,
          field,
        );
      }
    },
  );
  await t.test(
    "All product tags work as exact filters and each keyphrase finds its item",
    () => {
      const tags = [...new Set(ps.flatMap((p) => p.tags || []))];
      for (const tag of tags) {
        const results = match(ps, c, new URLSearchParams({ tag })).rows.map(
          (x) => x.p.id,
        );
        assert.deepEqual(
          results,
          ps
            .filter((p) =>
              p.tags?.some((t) => t.toLowerCase() === tag.toLowerCase()),
            )
            .map((p) => p.id),
          tag,
        );
      }
      for (const p of ps) {
        const results = match(
          ps,
          c,
          new URLSearchParams({ q: p.focusKeyphrase! }),
        );
        assert.equal(results.rows[0]?.p.id, p.id, p.focusKeyphrase);
        assert(!results.approx);
      }
      assert(
        match(ps, c, new URLSearchParams({ q: "silver lettering" })).rows.some(
          (x) => x.p.id === "RCJ-AMG",
        ),
      );
    },
  );
  await t.test(
    "Paginated canonicals, crawlable routes, production-only image sitemap and feed",
    () => {
      const list = Object.values(routes(c)).filter((route) => !route.target);
      assert.equal(new Set(list.map((route) => route.intro)).size, list.length);
      const shop = routes(c)["/shop"];
      assert.equal(
        listingInfo("/shop", shop, new URLSearchParams("page=2")).canonical,
        "/shop?page=2",
      );
      for (const input of [
        "page=2&color=Blue",
        "tag=crew",
        "page=0",
        "page=999",
        "page=01",
        "page=1.5",
        "sort=name",
      ]) {
        const info = listingInfo("/shop", shop, new URLSearchParams(input));
        assert.equal(info.canonical, "/shop");
        assert(!info.clean);
      }
      assert.equal(
        collectionData(c, shop, 2).mainEntity.itemListElement[0].position,
        13,
      );
      assert(publicPaths(c).includes(guidePath));
      assert.deepEqual(sitemapEntries(c), []);
      const fixture = structuredClone(c);
      fixture.products = [fixture.products[0]];
      const p = fixture.products[0];
      p.unverified = false;
      Object.assign(fixture.settings, {
        domain: "https://store.example",
        profileConfirmed: true,
        legal: "Test fixture",
        supportHours: "Weekdays 9–5",
        address: "Sample St",
        phone: "1234567890",
        contact: "fixture@local.test-store.com",
      });
      for (const [i, photo] of Object.values(p.media).flat().entries())
        photo.src = "/media/owner-" + i + ".webp";
      const before = process.env.ALLOW_INDEXING;
      process.env.ALLOW_INDEXING = "true";
      try {
        assert(merchantReady(fixture));
        const entry = sitemapEntries(fixture).find((x) =>
          x.url.endsWith(link(p)),
        );
        assert.equal(entry?.images?.length, productShots(p).length);
        const xml = feed(fixture, true, [p.id]).xml;
        assert(
          xml.includes(
            "<g:additional_image_link>https://store.example/media/owner-1.webp",
          ),
        );
        assert(xml.includes("<g:product_type>"));
        assert(xml.includes(p.name));
      } finally {
        if (before === undefined) delete process.env.ALLOW_INDEXING;
        else process.env.ALLOW_INDEXING = before;
      }
    },
  );
  await t.test(
    "Editorial migration and price edits preserve merchant text, media and inventory",
    () => {
      const base = catalog(true).products[0],
        merchant = structuredClone(base);
      const first = merchant.media[merchant.colors[0]][0];
      merchant.tags = ["Collectors edition", "Zip cuffs"];
      merchant.focusKeyphrase = "Independent racing apparel";
      merchant.meta = "Edited by the merchant";
      first.title = "First look";
      first.alt = "Updated product image";
      first.description = "Checked and edited";
      merchant.variants[0].stock = 17;
      const edit = (value: typeof base, old: typeof base) =>
        tx(() =>
          manage("admin", {
            id: base.id,
            kind: "product",
            value,
            revision: JSON.stringify(old),
            reason: "Edit metadata",
            source: "Preview only",
          }),
        );
      assert.throws(() => edit({ ...merchant, tags: ["Caps", "caps"] }, base));
      edit(merchant, base);
      run(
        "DELETE FROM documents WHERE kind='migrations' AND id='catalog-seo-v1'",
      );
      seed();
      const after = catalog(true).products[0];
      assert.deepEqual(after.tags, merchant.tags);
      assert.equal(after.meta, merchant.meta);
      assert.equal(after.variants[0].stock, 17);
      assert.deepEqual(after.media, merchant.media);
      const legacy = structuredClone(after);
      delete legacy.tags;
      delete legacy.focusKeyphrase;
      for (const shot of Object.values(legacy.media).flat()) {
        delete shot.view;
        delete shot.title;
        delete shot.description;
      }
      legacy.variants[0].priceCents++;
      edit(legacy, after);
      const updated = catalog(true).products[0];
      assert.deepEqual(updated.media, merchant.media);
      assert.deepEqual(updated.tags, merchant.tags);
      assert.equal(updated.focusKeyphrase, merchant.focusKeyphrase);
    },
  );
  db.close();
});
