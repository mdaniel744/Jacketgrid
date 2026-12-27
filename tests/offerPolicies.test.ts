import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { timeline } from "../lib/model";
import { businessSchema, productData, schema } from "../lib/seo";

test("Product offers match checkout and published US policies", async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jg-offers-"));
  const priorData = process.env.TURN_DATA;
  const priorIndex = process.env.ALLOW_INDEXING;
  process.env.TURN_DATA = tmp;
  process.env.ALLOW_INDEXING = "true";
  const { catalog, db } = await import("../lib/db");
  t.after(() => {
    db.close();
    if (priorData === undefined) delete process.env.TURN_DATA;
    else process.env.TURN_DATA = priorData;
    if (priorIndex === undefined) delete process.env.ALLOW_INDEXING;
    else process.env.ALLOW_INDEXING = priorIndex;
    fs.unlinkSync(path.join(tmp, "turn.sqlite"));
    fs.rmdirSync(tmp);
  });
  const { seed } = await import("../scripts/seed");
  const { price } = await import("../lib/commerce");
  seed();
  const c = catalog();
  c.settings.domain = "https://jacketgrid.com";
  assert.equal(businessSchema(c), null);
  for (const product of c.products) {
    const data = productData(c, product);
    const items = "hasVariant" in data ? data.hasVariant : [data];
    assert.equal(items.length, product.variants.length);
    for (const item of items) {
      const offer = item.offers;
      assert(offer, item.sku);
      assert.equal(offer.url, item.url);
      assert.equal(offer.seller, undefined);
      assert(!("gtin" in item || "mpn" in item));
      assert.equal(offer.shippingDetails.length, 2);
      for (const method of offer.shippingDetails) {
        const express = method.name === "Express";
        const cart = { items: [{ sku: item.sku, qty: 1 }], code: "" };
        const quote = price(c, cart, express);
        assert.equal(offer.price, (quote.subtotal / 100).toFixed(2));
        assert.equal(method.shippingRate.value, quote.shipping / 100);
        assert.equal(method.shippingRate.currency, quote.currency);
        assert.equal(method.shippingDestination.addressCountry, "US");
        const { handlingTime, transitTime } = method.deliveryTime;
        assert.equal(handlingTime.maxValue, timeline.handling);
        assert.deepEqual(
          [transitTime.minValue, transitTime.maxValue],
          express ? timeline.express : timeline.standard,
        );
      }
      const policy = offer.hasMerchantReturnPolicy;
      assert("merchantReturnDays" in policy);
      assert.equal(policy.merchantReturnDays, c.settings.returnDays);
      assert.equal(policy.returnMethod, "https://schema.org/ReturnByMail");
      assert.equal(
        policy.returnFees,
        "https://schema.org/ReturnFeesCustomerResponsibility",
      );
    }
  }

  const p = c.products.find((product) => product.variants.length > 1)!;
  c.products = [p];
  const [one, two] = p.variants;
  one.priceCents = 12344;
  two.priceCents = 12345;
  two.stock = 0;
  Object.assign(c.settings, {
    threshold: 12345,
    standard: 789,
    returnDays: 21,
  });
  const [first, second] = schema(c, p).hasVariant.map((v) => v.offers!);
  assert.equal(first.shippingDetails[0].shippingRate.value, 7.89);
  assert.equal(second.shippingDetails[0].shippingRate.value, 0);
  assert.equal(second.availability, "https://schema.org/OutOfStock");

  p.unverified = false;
  Object.assign(c.settings, {
    profileConfirmed: true,
    legal: "Test fixture",
    supportHours: "Weekdays 9-5",
  });
  const store = businessSchema(c);
  assert(store);
  assert.equal(store.hasMerchantReturnPolicy.merchantReturnDays, 21);
  assert.deepEqual(schema(c, p).hasVariant[0].offers?.hasMerchantReturnPolicy, {
    "@id": store.hasMerchantReturnPolicy["@id"],
  });
});
