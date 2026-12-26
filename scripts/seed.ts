import { saveWithSeo } from "./productSeo";
import { identity } from "../lib/identity";
import { policyDefaults, storePolicies, storeSettings } from "../lib/policies";
import { seedDrops } from "./drops";
import { seedRacewear } from "./racewear";
import { seedMotorsport } from "./motorsport";
import { enrich } from "./editorial";
import fs from "node:fs";
import { db, catalog, tx, put, get, doc, json } from "../lib/db";
import { slug, type Product, type Category, type Theme } from "../lib/model";
import assert from "node:assert/strict";
export function seed(source = "data/catalog.json") {
  const data = JSON.parse(fs.readFileSync(source, "utf8")) as {
    categories: Category[];
    themes: Theme[];
    products: Product[];
  };
  assert.equal(data.products.length, 42);
  assert.equal(
    new Set(data.products.flatMap((p) => p.variants.map((v) => v.sku))).size,
    444,
  );
  for (const c of data.categories)
    assert.equal(data.products.filter((p) => p.category === c.key).length, 3);
  for (const t of data.themes)
    assert.equal(
      data.products.filter(
        (p) =>
          p.theme === t.key &&
          data.categories.find((c) => c.key === p.category)?.type === "jacket",
      ).length,
      3,
    );
  tx(() => {
    db.exec(fs.readFileSync("migrations/001.sql", "utf8"));
    db.exec(fs.readFileSync("migrations/002.sql", "utf8"));
    db.exec(fs.readFileSync("migrations/003.sql", "utf8"));
    for (const cat of data.categories) put("category", cat.key, cat, true);
    for (const t of data.themes) put("theme", t.key, t, true);
    put(
      "coupon",
      "GRID10",
      { code: "GRID10", percent: 10, enabled: true },
      true,
    );
    put(
      "config",
      "collections",
      {
        "new-arrivals": "New Arrivals",
        "best-sellers": "Best Sellers",
        "limited-editions": "Limited Editions",
        gifts: "Gifts",
        sale: "Sale",
      },
      true,
    );
    put(
      "config",
      "store",
      {
        ...identity,
        ...policyDefaults,
        domain: "http://127.0.0.1:4534",
        locale: "en-US",
        currency: "USD",
        zone: "America/New_York",
        accent: "#dc261b",
        threshold: 12500,
        standard: 800,
        express: 1900,
        embroidery: 1500,
        returnDays: 30,
        hero: "Wear your number.",
        heroLink: "T27-007",
        heroImage: "/hero.webp",
        banner: "Free US shipping on orders {threshold}+",
        edit: ["T27-007", "T27-001", "T27-004", "T27-010"],
        home: [
          "styles",
          "edit",
          "teams",
          "vehicles",
          "personalize",
          "new-arrivals",
          "gifts",
        ],
        nav: [
          "jackets",
          "apparel",
          "accessories",
          "motorsport",
          "personalize",
          "sale",
        ],
        tax: 0,
        taxConfigured: false,
      },
      true,
    );
    put(
      "config",
      "rules",
      {
        threads: [
          "White",
          "Red",
          "Gold",
          "Black",
          "Royal blue",
          "Pink",
          "Silver",
          "Green",
        ],
        placements: Object.fromEntries(
          data.categories.map((c) => [
            c.key,
            c.key === "cap"
              ? ["Side panel"]
              : ["Chest", "Sleeve", "Left sleeve"],
          ]),
        ),
        days: 3,
      },
      true,
    );
    put("config", "policies", storePolicies(), true);
    if (!doc("migrations", "store-orders-v1", false)) {
      const settings = doc("config", "store", { domain: "" });
      if (
        ["http://127.0.0.1:4529", "http://127.0.0.1:4530"].includes(
          settings.domain,
        )
      ) {
        settings.domain = "http://127.0.0.1:4534";
        put("config", "store", settings);
      }
      put("config", "policies", storePolicies(doc("config", "policies", {})));
      put("migrations", "store-orders-v1", true, true);
    }
    const seoInstalled = doc("migrations", "catalog-seo-v1", false);
    const upgraded = doc("migrations", "motorsport-v1", false);
    if (!upgraded) {
      const rules = doc<import("../lib/model").Rules>("config", "rules", {
        threads: [],
        placements: {},
        days: 3,
      });
      if (json(rules.threads) === json(["White", "Red", "Gold", "Black"]))
        rules.threads.push("Royal blue", "Pink", "Silver", "Green");
      for (const key of Object.keys(rules.placements))
        if (json(rules.placements[key]) === json(["Chest", "Sleeve"]))
          rules.placements[key].push("Left sleeve");
      put("config", "rules", rules);
    }
    for (const p of data.products) {
      const existing = get<{ data: string }>(
        "SELECT data FROM products WHERE id=?",
        p.id,
      );
      if (existing && seoInstalled) continue;
      const c = data.categories.find((c) => c.key === p.category)!,
        t = data.themes.find((t) => t.key === p.theme)!,
        short =
          ["polo", "tee", "jersey"].includes(p.category) && p.id !== "T27-024",
        ease =
          (
            { Relaxed: 5, Boxy: 6, Slim: 0, Cropped: 2 } as Record<
              string,
              number
            >
          )[p.fit || ""] ?? 2;
      p.chart =
        c.type === "accessory"
          ? []
          : c.sizes.map((_, i) => [
              82 + i * 6,
              45 + i * 3 + ease,
              39 + i * 2 + ease,
              61 +
                i * 2 +
                (p.fit === "Cropped"
                  ? -9
                  : p.category === "pit"
                    ? -4
                    : p.category === "hoodie"
                      ? 4
                      : 0),
              short ? 20 + i : 59 + i,
            ]);
      p.pockets =
        c.type === "jacket"
          ? p.category === "vintage"
            ? "Twin front pockets"
            : "Two side pockets"
          : p.category === "hoodie"
            ? "Front hand pocket"
            : p.category === "bag"
              ? "Main zipped compartment"
              : p.id === "T27-027"
                ? "Chest pocket"
                : "";
      p.care =
        p.category === "leather"
          ? "Blot moisture with a soft cloth. Use a leather specialist for cleaning."
          : p.category === "tumbler"
            ? "Hand wash the lid and vessel separately. Leave open to dry."
            : c.type === "accessory"
              ? "Spot clean gently and dry in the shade."
              : p.material.includes("Wool")
                ? "Air after wear and use a specialist wool cleaner."
                : "Wash inside out on a cool gentle cycle with similar colors. Air dry away from direct heat.";
      p.intro =
        t.team +
        " • " +
        t.make +
        " " +
        t.model +
        " • No. " +
        t.competitor.number;
      p.seo = p.name + " | " + t.team;
      p.meta = (
        p.description +
        " Explore " +
        p.colors.join(" and ") +
        " in " +
        p.material.toLowerCase() +
        "."
      ).slice(0, 158);
      p.status = "published";
      p.unverified = true;
      p.media = {};
      for (const color of p.colors) {
        p.media[color] = ["Front", "Back", "Detail"].map((a, i) => ({
          src:
            "/photos/" +
            p.id +
            "-" +
            slug(color) +
            "-" +
            (i === 1 ? 1 : 0) +
            ".webp",
          alt:
            a +
            " view of the " +
            color.toLowerCase() +
            " " +
            p.name +
            " in " +
            p.material.toLowerCase(),
        }));
        if (p.id === "T27-007" && color === "Black")
          p.media[color].push({
            src: "/phone.webp",
            alt: "No. 27 back embroidery and striped sleeves worn at the track",
          });
      }
      const oldDefaults = structuredClone(p);
      enrich(p);
      saveWithSeo(p, "Original generated sample imagery", oldDefaults);
    }
    seedMotorsport(seoInstalled);
    seedRacewear(seoInstalled);
    seedDrops();
    // Owner-confirmed launch allocation. ECOM-bound stores receive the same
    // update from the scoped sync, retaining their existing reservation deltas.
    if (
      !doc("ecom", "binding", null) &&
      !doc("migrations", "bank-stock-v1", false)
    ) {
      const setStock = db.prepare(
        "UPDATE variants SET stock=max(0,5 + stock - ?) WHERE sku=? AND stock<=? AND NOT EXISTS(SELECT 1 FROM ledger WHERE type='stock' AND ref=? AND json_extract(data,'$.reason') NOT LIKE 'JG-%' AND json_extract(data,'$.reason') NOT LIKE '% JG-%')",
      );
      const clearSale = db.prepare(
        "UPDATE variants SET compare=NULL WHERE sku=? AND price=? AND compare=? AND starts IS NULL AND ends IS NULL",
      );
      for (const p of data.products)
        for (const v of p.variants) {
          setStock.run(v.stock, v.sku, v.stock, v.sku);
          if (v.compareAtCents)
            clearSale.run(v.sku, v.priceCents, v.compareAtCents);
        }
      put(
        "config",
        "confirmedOffers",
        catalog(true).products.map((p) => p.id),
      );
      put("migrations", "bank-stock-v1", true);
    }
    if (!doc("migrations", "jacketgrid-contact-v1", false)) {
      put("config", "store", storeSettings(doc("config", "store", {})));
      put("config", "policies", storePolicies(doc("config", "policies", {})));
      put("migrations", "jacketgrid-contact-v1", true, true);
    }
    const store = doc("config", "store", { domain: "" });
    if (
      ["http://127.0.0.1:4532", "http://127.0.0.1:4533"].includes(store.domain)
    ) {
      store.domain = "http://127.0.0.1:4534";
      put("config", "store", store);
    }
    if (!seoInstalled) put("migrations", "catalog-seo-v1", true, true);
    put("migrations", "motorsport-v1", true, true);
  });
  const c = catalog(true);
  console.log(
    c.products.length,
    "designs,",
    c.products.flatMap((p) => p.variants).length,
    "variants",
  );
}
if (process.argv[1]?.endsWith("seed.ts")) seed(process.argv[2]);
