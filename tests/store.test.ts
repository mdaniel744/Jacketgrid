import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";
import type { Item, Session, Address, Coupon } from "../lib/model";
import {
  reviewedOrder,
  isMotor,
  isRacingAccessory,
  optionsFor,
  position,
} from "../lib/model";
import { match, routes } from "../lib/shop";
import { storeSettings, hasSampleDetails } from "../lib/policies";
import { schema, feed, businessSchema, publicPaths } from "../lib/seo";
process.env.TURN_DATA = fs.mkdtempSync(path.join(os.tmpdir(), "turn-test-"));
test("Turn 27 isolated SQLite integration", async (t) => {
  const { seed } = await import("../scripts/seed");
  const { catalog, db, doc, put, tx, orders, uid, get } =
    await import("../lib/db");
  const {
    returnWindow,
    service,
    changeOrder,
    confirmPayment,
    checkoutSchema,
    checkout,
    mutate,
    shopper,
    price,
    signOrder,
    authorized,
    merge,
  } = await import("../lib/commerce");
  const { manage } = await import("../lib/admin");
  seed();
  seed();
  const c = catalog(),
    coupon = doc<Coupon>("coupon", "GRID10", {} as Coupon);
  const vs = c.products.flatMap((p) => p.variants),
    one = c.products[0],
    seven = c.products[6],
    eight = c.products[7],
    i7 = { sku: "T27-007-BLACK-M", qty: 1 },
    custom = {
      text: "NIA",
      confirmed: true,
      placement: "Chest",
      thread: "White",
    };
  const guest = (): Session => ({ owner: uid(), token: "", user: null });
  await t.test("idempotent seed and media matrix", async () => {
    assert.equal(c.products.filter((p) => p.id.startsWith("T27-")).length, 42);
    assert.equal(c.products.filter(isMotor).length, 13);
    assert.equal(c.products.filter(isRacingAccessory).length, 6);
    assert.equal(c.products.length, 61);
    assert.equal(vs.filter((x) => x.sku.startsWith("T27-")).length, 444);
    assert.equal(vs.length, 598);
    assert.equal(new Set(vs.map((x) => x.sku)).size, vs.length);
    assert.equal(c.categories.length, 16);
    for (const cat of c.categories)
      assert.equal(
        c.products.filter(
          (x) => x.category === cat.key && x.id.startsWith("T27-"),
        ).length,
        ["crew", "vest"].includes(cat.key) ? 0 : 3,
        cat.key,
      );
    for (const p of c.products)
      for (const col of p.colors) {
        const shots = p.media[col];
        assert(shots.length >= (isRacingAccessory(p) ? 2 : 3), p.id);
        if (p.id === "RCA-ALFACAP") {
          assert.notEqual(shots[0].alt, shots[1].alt);
          assert.match(shots[1].alt, /detail/i);
        } else {
          assert(new Set(shots.map((shot) => shot.src)).size >= 2, p.id);
        }
        for (const img of shots) {
          const file = "public" + img.src;
          if (!isRacingAccessory(p)) {
            assert(fs.statSync(file).size > 3000, img.src);
            continue;
          }
          // Reject small supplier thumbnails masquerading as gallery photos.
          const meta = await sharp(file).metadata();
          assert.equal(meta.format, "webp", file);
          assert(Math.min(meta.width, meta.height) >= 300, file);
          assert(img.alt.trim(), file);
        }
      }
    for (const x of Object.keys(c.collections))
      assert(routes(c)["/collections/" + x].products.length);
  });
  await t.test(
    "jacket-first merchandising, original styles and racing accessories",
    () => {
      const listings = routes(c);
      const ids = (path: string) => listings[path].products.map((p) => p.id);
      const originals = c.products.filter((p) => p.id.startsWith("T27-"));
      assert.deepEqual(
        ids("/collections/turn-27-originals"),
        originals.map((p) => p.id),
      );
      assert.deepEqual(
        ids("/jackets/hooded-varsity-jackets"),
        originals.filter((p) => p.category === "varsity").map((p) => p.id),
      );
      const jackets = ids("/motorsport/car-jackets");
      for (const path of ["/shop", "/jackets"])
        assert.deepEqual(ids(path).slice(0, 13), jackets);
      assert.equal(ids("/jackets").length, 31);
      assert(listings["/shop"].products.slice(13, 19).every(isRacingAccessory));
      const caps = ["RCA-ALFACAP", "RCA-CAMCAP"];
      const crew = [
        "RCA-ALFASHIRT",
        "RCA-BMWSHIRT",
        "RCA-C1VEST",
        "RCA-CAMVEST",
      ];
      assert.deepEqual(ids("/collections/racing-caps").sort(), caps);
      assert.deepEqual(ids("/collections/pit-crew").sort(), crew);
      assert.deepEqual(
        ids("/motorsport/racing-accessories").sort(),
        [...caps, ...crew].sort(),
      );
      for (const path of ["/accessories", "/accessories/caps"])
        assert.deepEqual(ids(path).slice(0, 2).sort(), caps);
      assert.deepEqual(ids("/apparel").slice(0, 4).sort(), crew);
      assert(!listings["/drivers/"]);
      assert(!listings["/teams/"]);
      for (const route of Object.values(listings)) {
        if (/^\/(teams|drivers)\//.test(route.path))
          assert(!route.products.some(isRacingAccessory), route.path);
      }
    },
  );
  await t.test("racing hat synonyms, make search and price filters", () => {
    const search = (q: string, filters: Record<string, string> = {}) =>
      match(c.products, c, new URLSearchParams({ q, ...filters })).rows.map(
        (row) => row.p,
      );
    for (const query of ["hat", "hats", "caps", "racing hats", "headwear"]) {
      const hits = search(query);
      assert.equal(hits.length, 5, query);
      assert(
        hits.every((p) => p.category === "cap"),
        query,
      );
      assert(hits.slice(0, 2).every(isRacingAccessory), query);
    }
    assert.deepEqual(
      search("camaro hat").map((p) => p.id),
      ["RCA-CAMCAP"],
    );
    assert.deepEqual(
      search("alfa romeo cap").map((p) => p.id),
      ["RCA-ALFACAP"],
    );
    assert.equal(
      search("racing hats", { min: "39.95", max: "39.95" }).length,
      2,
    );
    assert.equal(search("camaro hat", { max: "39.94" }).length, 0);
    assert.equal(search("pit crew apparel", { category: "vest" }).length, 2);
    assert.equal(search("pit crew apparel", { category: "crew" }).length, 2);
    assert.equal(search("turn 27 originals").length, 42);
  });
  await t.test(
    "accessory sizes, price schedules and unsupported embroidery",
    () => {
      const sizes = ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
      for (const p of c.products.filter(isRacingAccessory)) {
        assert(p.demo && !p.personalizable, p.id);
        assert.deepEqual(position(p, c.rules), []);
        assert.equal(p.chart.length, 0);
        assert(
          schema(c, p).hasVariant.every((x) => !x.offers),
          p.id,
        );
        const first = p.variants[0];
        const item = { sku: first.sku, qty: 1 };
        if (p.category === "cap") {
          assert.equal(p.variants.length, 1);
          assert.equal(first.size, "Adjustable");
          assert.equal(first.priceCents, 3995);
          assert.equal(
            optionsFor(p, new URLSearchParams("size=M")).size,
            "Adjustable",
          );
          assert.equal(
            price(c, { items: [item], code: "" }, false, true, coupon).total,
            4795,
          );
        } else {
          assert.deepEqual(
            p.variants.map((v) => v.size),
            sizes,
            p.id,
          );
          const base = p.category === "vest" ? 16900 : 12900;
          assert.equal(first.priceCents, base, p.id);
          assert.equal(
            p.variants.at(-1)?.priceCents,
            base + (p.id === "RCA-ALFASHIRT" ? 2000 : 2495),
            p.id,
          );
        }
        assert.throws(
          () =>
            mutate(guest(), c, "add", {
              item: {
                ...item,
                custom: {
                  ...custom,
                  placement: p.category === "cap" ? "Side panel" : "Chest",
                },
              },
            }),
          /embroidery/i,
        );
      }
    },
  );
  await t.test("search, aliases, exact color and price intersection", () => {
    for (const q of ["27", "NV27", "#27", "Nia Vale", "Avero S1"])
      assert.deepEqual(
        match(c.products, c, new URLSearchParams({ q })).rows.map(
          (x) => x.p.id,
        ),
        c.products.filter((p) => p.theme === "A").map((p) => p.id),
      );
    assert.equal(
      match(c.products, c, new URLSearchParams({ q: "red leather XXL" }))
        .rows[0].v.priceCents,
      17900,
    );
    for (const [color, size] of [
      ["Red", "M"],
      ["Black", "2XL"],
    ])
      assert.equal(
        match([one], c, new URLSearchParams({ color, size })).rows.length,
        0,
      );
    assert.deepEqual(
      optionsFor(
        seven,
        new URLSearchParams("color=black&size=M&view=back&utm_source=preview"),
      ),
      { size: "M", color: "Black", view: 1 },
    );
    assert.equal(
      optionsFor(seven, new URLSearchParams({ variant: i7.sku })).size,
      "M",
    );
    assert.equal(c.products[34].variants[0].size, "One");
  });
  await t.test(
    "race car taxonomy, price schedules and design validation",
    () => {
      const motor = routes(c)["/motorsport/car-jackets"].products;
      assert.equal(motor.length, 13);
      assert.equal(motor.flatMap((x) => x.colors).length, 15);
      assert(
        motor.every(
          (p) => p.demo && p.personalizable && p.category === "bomber",
        ),
      );
      assert.equal(
        routes(c)["/motorsport/car-jackets/ferrari"].products.length,
        2,
      );
      for (const q of [
        "Cadillac",
        "GTR",
        "RX8",
        "Miata",
        "Corvette C1",
        "vw",
        "Petronas",
        "BMW",
      ]) {
        assert(match(motor, c, new URLSearchParams({ q })).rows.length, q);
      }
      const cad = match(
        motor,
        c,
        new URLSearchParams({ q: "cadillac pink 2XL" }),
      ).rows[0];
      assert.equal(cad.v.priceCents, 21395);
      assert.equal(cad.v.color, "Pink & Black");
      const u = guest(),
        sku = cad.v.sku;
      const add = (data: Record<string, unknown>) =>
        mutate(u, c, "add", {
          item: { sku, qty: 1, custom: { ...custom, ...data } },
        });
      for (const bad of [
        { text: " " },
        { text: "--" },
        { text: "Ä" },
        { text: "JOE🚀" },
        { text: "1234567890123" },
        { font: "bogus" },
        { placement: "Side panel" },
        { scale: "XXL" },
        { thread: "bogus" },
        { confirmed: false },
      ])
        assert.throws(() => add(bad));
      add({ text: " MAX " });
      add({ text: "MAX", font: "Block", scale: "Standard" });
      assert.equal(shopper(u, c).quote.lines[0].qty, 2);
      add({ text: "MAX", font: "Italic" });
      add({ text: "MAX", scale: "Small" });
      add({ text: "MAX", placement: "Left sleeve" });
      const bag = shopper(u, c);
      assert.equal(bag.quote.lines.length, 4);
      assert.equal(bag.quote.fees, 7500);
      assert.equal(bag.quote.total, (21395 + 1500) * 5);
      assert.throws(() => add({ text: "another" }));
      assert.equal(shopper(u, c).quote.lines.length, 4);
      const cap = c.products.find((x) => x.category === "cap")!;
      assert.throws(() =>
        mutate(guest(), c, "add", {
          item: { sku: cap.variants.find((x) => x.stock)!.sku, qty: 1, custom },
        }),
      );
    },
  );
  await t.test("line rounding, shipping and embroidery", () => {
    const calc = (v: Item, code = "GRID10") =>
      price(c, { items: [v], code }, false, true, coupon);
    assert.equal(calc({ ...i7, custom }).total, 14400);
    assert.equal(
      calc({ sku: eight.variants.find((x) => x.stock)!.sku, qty: 1 }).total,
      12510,
    );
    assert.equal(
      calc(
        { sku: c.products[24].variants.find((x) => x.stock)!.sku, qty: 1 },
        "",
      ).total,
      4700,
    );
    const u = guest(),
      a = guest();
    mutate(u, c, "add", { item: { ...i7, custom } });
    mutate(u, c, "add", {
      item: { ...i7, custom: { ...custom, text: "VALE" } },
    });
    assert.equal(shopper(u, c).quote.lines.length, 2);
    mutate(u, c, "change", {
      index: 0,
      before: shopper(u, c).cart.items[0],
      item: i7,
    });
    assert.equal(shopper(u, c).quote.fees, 1500);
    merge(u.owner, a.owner, c);
    assert.equal(shopper(a, c).quote.lines.length, 2);
    assert.equal(shopper(u, c).quote.total, 0);
  });
  await t.test(
    "private tracking, payment validation, duplicate submit, last unit and single restock",
    () => {
      const a = guest(),
        b = guest(),
        v = vs[0];
      db.prepare("update variants set stock=1 where sku=?").run(v.sku);
      const item = { sku: v.sku, qty: 1 };
      for (const s of [a, b]) mutate(s, c, "add", { item });
      const address: Address = {
        name: "Demo Fan",
        city: "New York",
        country: "US",
        street: "1 Sample St",
        zip: "10001",
        state: "NY",
      };
      const input = {
        email: "test@example.com",
        address,
        billing: address,
        paymentMethod: "bank_transfer" as const,
        attempt: uid(),
        total: shopper(a, c).quote.total,
        expected: reviewedOrder(shopper(a, c).cart, shopper(a, c).quote),
        express: false,
      };
      const stock = () =>
        get<{ stock: number }>("SELECT stock FROM variants WHERE sku=?", v.sku)!
          .stock;
      assert(
        !checkoutSchema.safeParse({ ...input, scenario: "success" }).success,
      );
      assert(
        !checkoutSchema.safeParse({ ...input, paymentMethod: "wire" }).success,
      );
      assert(!checkoutSchema.safeParse({ ...input, card: "unwanted" }).success);
      assert(
        !checkoutSchema.safeParse({
          ...input,
          address: { ...address, state: "ZZ" },
        }).success,
      );
      assert.throws(() => checkout(a, { ...input, total: 1 }), /changed/);
      assert.throws(() => checkout(a, { ...input, express: true }), /changed/);
      assert.equal(shopper(a, c).cart.items.length, 1);
      assert.equal(stock(), 1);
      const id = checkout(a, input);
      assert.equal(checkout(a, input), id);
      assert.throws(
        () => checkout(a, { ...input, paymentMethod: "crypto" }),
        /already/,
      );
      assert.equal(shopper(a, c).cart.items.length, 0);
      assert.equal(stock(), 0);
      assert.throws(
        () => checkout(b, { ...input, attempt: uid() }),
        /available/,
      );
      const o = orders()[0];
      assert.equal(orders().length, 1);
      assert.equal(o.status, "Awaiting payment");
      assert.equal(o.snapshot.paymentMethod, "bank_transfer");
      assert(!o.paidAt);
      for (const state of ["Processing", "Shipped", "Delivered", "Refunded"])
        assert.throws(() => tx(() => changeOrder(id, state, "admin", "X")));
      assert.throws(() =>
        tx(() => confirmPayment(id, "admin", "1111-2222-3333-4444")),
      );
      assert(!authorized(o, b));
      assert(!authorized(o, b, "wrong"));
      assert(authorized(o, b, signOrder(id)));
      tx(() => changeOrder(id, "Cancelled", "admin"));
      tx(() => changeOrder(id, "Cancelled", "admin"));
      assert.equal(stock(), 1);
      assert.throws(() => tx(() => confirmPayment(id, "admin", "TOO-LATE")));
    },
  );
  await t.test("delivery date, mixed orders and customer returns", () => {
    const user = guest(),
      address: Address = {
        name: "Demo Fan",
        city: "New York",
        state: "NY",
        country: "US",
        street: "1 Sample St",
        zip: "10001",
      };
    mutate(user, c, "add", { item: { ...i7, custom } });
    mutate(user, c, "add", { item: i7 });
    const s = shopper(user, c),
      id = checkout(user, {
        email: "test@example.com",
        address,
        billing: address,
        paymentMethod: "credit_card",
        attempt: uid(),
        total: s.quote.total,
        expected: reviewedOrder(s.cart, s.quote),
        express: false,
      });
    db.prepare(
      "UPDATE orders SET created='2020-01-01 00:00:00' WHERE id=?",
    ).run(id);
    const order = () => orders(user.owner)[0];
    assert.throws(() => service(order(), "Return", "Jacket", 1));
    tx(() => confirmPayment(id, "admin", "REF-PAID"));
    assert.equal(order().status, "Processing");
    assert(order().paidAt);
    assert.throws(() => tx(() => confirmPayment(id, "admin", "DUPLICATE")));
    assert.throws(() => tx(() => changeOrder(id, "Cancelled", "admin")));
    assert.throws(() => tx(() => changeOrder(id, "Shipped", "admin")));
    tx(() => changeOrder(id, "Shipped", "admin", "T27-SHIP"));
    tx(() => changeOrder(id, "Delivered", "admin"));
    const original = doc("delivery", id, "");
    assert(original);
    assert(returnWindow(order())?.open);
    assert.throws(() => service(order(), "Return", "Jacket", 0));
    assert.throws(() => service(order(), "Return", "Jacket", 2));
    service(order(), "Exchange", "Larger", 1);
    service(order(), "Defect support", "Faulty seam", 0);
    put("delivery", id, "2026-03-01T23:10:00Z");
    tx(() => changeOrder(id, "Delivered", "admin", "Updated"));
    assert(returnWindow(order(), new Date("2026-04-01T03:59:59Z"))?.open);
    assert(!returnWindow(order(), new Date("2026-04-01T04:00:00Z"))?.open);
    db.prepare("DELETE FROM documents WHERE kind='delivery' AND id=?").run(id);
    assert(returnWindow(order())?.open, "older delivery event available");
    assert.throws(() =>
      tx(() => changeOrder(id, "Refunded", "admin", "", true)),
    );
    assert.throws(() =>
      tx(() => changeOrder(id, "Refunded", "admin", "", true, "ref-paid")),
    );
    assert.equal(order().status, "Delivered");
    tx(() => changeOrder(id, "Refunded", "admin", "", false, "REF-REFUND"));
    assert(order().refundedAt);
    assert.equal(order().refundReference, "REF-REFUND");
    assert(!order().restocked);
  });
  await t.test(
    "express crypto orders preserve reviewed totals, guest phone and separate billing",
    () => {
      const u = guest();
      const address: Address = {
        name: "Test Shopper",
        street: "27 Sample Road",
        city: "Portland",
        state: "OR",
        country: "US",
        zip: "97201",
      };
      const p = c.products.find((p) => p.id === "RCA-CAMCAP")!;
      mutate(u, c, "add", { item: { sku: p.variants[0].sku, qty: 1 } });
      const s = shopper(u, c, true);
      const input = {
        address,
        billing: { ...address, street: "42 Test Street" },
        email: "local@example.test",
        phone: "5035550127",
        express: true,
        paymentMethod: "crypto" as const,
        attempt: uid(),
        total: s.quote.total,
        expected: reviewedOrder(s.cart, s.quote),
      };
      const id = checkout(u, input);
      const o = orders(u.owner)[0];
      assert.equal(o.snapshot.quote.shipping, c.settings.express);
      assert.equal(o.snapshot.paymentMethod, "crypto");
      assert.equal(o.snapshot.phone, input.phone);
      assert.deepEqual(o.snapshot.billing, input.billing);
      assert.throws(
        () => tx(() => confirmPayment(id, "admin", "ref-paid")),
        /already/,
      );
      assert.equal(orders(u.owner)[0].status, "Awaiting payment");
      tx(() => confirmPayment(id, "admin", "TEST-CRYPTO-REF"));
      assert.equal(orders(u.owner)[0].paymentReference, "TEST-CRYPTO-REF");
      db.prepare(
        "update orders set snapshot=json_remove(snapshot,'$.paymentMethod') where id=?",
      ).run(id);
      assert.throws(
        () => tx(() => changeOrder(id, "Shipped", "admin", "TRACK")),
        /read-only/,
      );
    },
  );
  await t.test("policy paths, old profile migration and indexing gates", () => {
    const old = storeSettings({
      legal: "Turn 27 • Demo storefront",
      contact: "hello@turn27.example",
      standard: 845,
    });
    assert.equal(old.standard, 845);
    assert.equal(old.legal, "Turn 27 Motorsport Apparel LLC");
    assert.equal(old.contact, "support@turn27.example");
    assert(hasSampleDetails(old));
    assert.equal(businessSchema(c), null);
    for (const x of [
      "shipping",
      "returns",
      "about",
      "contact",
      "payments",
      "terms",
      "privacy",
    ])
      assert(publicPaths(c).includes("/" + x));
    assert.throws(() =>
      manage("admin", {
        id: "store",
        kind: "store",
        value: { ...c.settings, profileConfirmed: true },
      }),
    );
  });
  await t.test("structured data and export gates", () => {
    assert.equal(
      schema(c, { ...seven, demo: false }).hasVariant.find(
        (x) => x.sku === i7.sku,
      )?.offers?.price,
      "129.00",
    );
    assert(schema(c, seven).hasVariant.every((x) => !x.offers));
    assert.equal(Object.keys(feed(c, true).exclusions).length, 598);
    const fixture = structuredClone(c);
    fixture.products = [structuredClone(seven)];
    const p = fixture.products[0];
    p.demo = false;
    fixture.settings.domain = "https://store.example";
    for (const col of p.colors) p.media[col][0].src = "/media/sample.webp";
    assert.equal(feed(fixture, true, [p.id]).xml.split("<item>").length, 1);
    Object.assign(fixture.settings, {
      profileConfirmed: true,
      legal: "Test fixture",
      supportHours: "Weekdays 9–5",
      address: "Sample St",
      phone: "1234567890",
      contact: "fixture@local.test-store.com",
    });
    const xml = feed(fixture, true, [p.id]).xml;
    assert.equal(xml.split("<item>").length, 15);
    assert(xml.includes("<g:sale_price>129.00 USD</g:sale_price>"));
    assert(xml.includes("variant=T27-007-BLACK-M"));
    assert(xml.includes("item_group_id"));
  });
  await t.test(
    "admin price and inventory updates visible, archive respected",
    () => {
      const p = catalog(true).products[0],
        old = JSON.stringify(p);
      p.variants[0].priceCents = 17500;
      p.variants[0].stock = 11;
      const save = (revision: string) =>
        tx(() =>
          manage("admin", {
            id: p.id,
            kind: "product",
            value: p,
            revision,
            reason: "Test adjustment",
            source: "local",
          }),
        );
      save(old);
      assert.equal(catalog().products[0].variants[0].stock, 11);
      assert.equal(catalog().products[0].variants[0].priceCents, 17500);
      const fresh = JSON.stringify(catalog(true).products[0]);
      p.status = "archived";
      save(fresh);
      assert(!catalog().products.some((x) => x.id === p.id));
      assert(!routes(catalog())["/shop"].products.some((x) => x.id === p.id));
      put("config", "checked", true);
    },
  );
  db.close();
});
