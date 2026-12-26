import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reviewedOrder } from "../lib/model";
import { idFor, hash } from "../deploy/ecom-catalog.mjs";

test("ECOM order bridge keeps manual invoicing, order totals and stock in sync", async () => {
  process.env.TURN_DATA = mkdtempSync(join(tmpdir(), "jg-orders-"));
  const { syncOrders } = await import("../deploy/order-worker.mjs");
  const { seed } = await import("../scripts/seed");
  const { tx, put, catalog, uid, orderById, db, get } =
    await import("../lib/db");
  const { checkout, shopper, mutate, changeOrder } =
    await import("../lib/commerce");
  const { pendingOrders, applyOrderUpdates } =
    await import("../scripts/orderSync");
  seed();
  const store = "11111111-1111-4111-8111-111111111111";
  const skus = catalog()
    .products.flatMap((p) => p.variants.map((v) => idFor(store, "sku", v.sku)))
    .sort();
  const pin = { store, manifest: hash(JSON.stringify(skus)), verified: true };
  assert.throws(() => tx(pendingOrders), /binding/);
  put("config", "store", {
    ...catalog().settings,
    domain: "https://jacketgrid.com",
  });
  put("ecom", "binding", pin);
  const sku = "T27-007-BLACK-M";
  const stock = () =>
    get<{ stock: number }>("select stock from variants where sku=?", sku)!
      .stock;
  const place = () => {
    const s = { owner: uid(), token: "", user: null },
      c = catalog();
    mutate(s, c, "add", {
      item: {
        sku,
        qty: 1,
        custom: {
          text: "NIA",
          confirmed: true,
          thread: "White",
          placement: "Chest",
        },
      },
    });
    mutate(s, c, "coupon", { code: "GRID10" });
    const { cart, quote } = shopper(s, c, true);
    const address = {
      name: "Test buyer",
      street: "21 Test Street",
      city: "Portland",
      state: "OR",
      country: "US" as const,
      zip: "97201",
    };
    return checkout(s, {
      attempt: uid(),
      paymentMethod: "bank_transfer",
      address,
      billing: { ...address, street: "12 Billing Street" },
      email: "buyer@example.test",
      express: true,
      expected: reviewedOrder(cart, quote),
      total: quote.total,
    });
  };
  const id = place(),
    cancelled = place();
  const outgoing = tx(pendingOrders);
  assert.equal(outgoing.entries.length, 2);
  const first = outgoing.entries.find((e) => e.id === id)!.create!;
  assert.equal(first.auto_invoice, false);
  assert.equal(first.discount_amount, 12.9);
  assert.equal(first.subtotal, 144);
  assert.equal(first.shipping_amount, 19);
  assert.equal(first.total_amount, 150.1);
  assert.equal(first.line_items[0].line_subtotal, 144);
  assert(first.line_items[0].title.includes("NIA"));
  assert.equal(first.billing_address.address_line_1, "12 Billing Street");
  assert(!JSON.stringify(outgoing).includes("owner"));
  const rows = new Map<string, Record<string, unknown>>();
  let inserts = 0;
  const api = {
    send: async (path: string, opts: RequestInit) => {
      const url = new URL(path, "https://example.test");
      assert.equal(url.pathname, "/rest/v1/checkout_orders");
      if (opts.method === "POST") {
        const data = JSON.parse(String(opts.body));
        assert(!rows.has(data.id));
        assert.equal(data.store_id, store);
        assert.equal(data.auto_invoice, false);
        inserts++;
        rows.set(data.id, data);
        return Response.json([data]);
      }
      assert.equal(url.searchParams.get("store_id"), "eq." + store);
      if (opts.method === "PATCH") {
        const record = rows.get(url.searchParams.get("id")!.slice(3))!;
        assert.equal(record.order_number, cancelled);
        assert.equal(url.searchParams.get("payment_status"), "eq.pending");
        Object.assign(record, JSON.parse(String(opts.body)));
        return Response.json([record]);
      }
      return Response.json(
        [...rows.values()].filter((v) =>
          url.searchParams.get("id")!.includes(String(v.id)),
        ),
      );
    },
  };
  await assert.rejects(syncOrders(api, { ...pin, verified: false }, outgoing));
  await syncOrders(api, pin, outgoing);
  const cycle = async () => {
    const batch = tx(pendingOrders);
    const result = await syncOrders(api, pin, batch);
    assert.equal(result.errors, 0);
    tx(() => applyOrderUpdates(result));
  };
  await cycle();
  assert.equal(inserts, 2);
  assert(!JSON.stringify(tx(pendingOrders)).includes("buyer@example.test"));
  const row = rows.get(first.id)!;
  Object.assign(row, {
    invoice_status: "sent",
    invoice_sent_at: new Date().toISOString(),
  });
  tx(() => changeOrder(cancelled, "Cancelled", "buyer"));
  await cycle();
  assert.equal(orderById(id)!.invoiceStatus, "sent");
  assert.equal(orderById(id)!.status, "Awaiting payment");
  assert.equal(
    rows.get(idFor(store, "order", cancelled))!.order_status,
    "cancelled",
  );
  assert.equal(stock(), 4);
  row.total_amount = 10;
  row.payment_status = "paid";
  const bad = await syncOrders(api, pin, tx(pendingOrders));
  assert.equal(bad.errors, 1);
  assert.equal(bad.records.length, 0);
  row.total_amount = first.total_amount;
  await cycle();
  await cycle();
  assert.equal(orderById(id)!.status, "Processing");
  assert.equal(stock(), 4);
  Object.assign(row, { order_status: "shipped", tracking_number: "TST-142" });
  await cycle();
  assert.equal(orderById(id)!.status, "Shipped");
  row.order_status = "completed";
  await cycle();
  assert.equal(orderById(id)!.status, "Delivered");
  row.payment_status = "refunded";
  await cycle();
  assert.equal(orderById(id)!.status, "Refunded");
  assert.equal(stock(), 4);
  const another = place();
  await cycle();
  rows.get(idFor(store, "order", another))!.order_status = "cancelled";
  await cycle();
  await cycle();
  assert.equal(stock(), 4);
  assert.equal(orderById(another)!.status, "Cancelled");
  assert.equal(tx(pendingOrders).entries.length, 0);
  db.close();
});
