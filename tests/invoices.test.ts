import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { reviewedOrder } from "../lib/model";
import { renderInvoice } from "../lib/invoice";

test("Manual bank invoices in an isolated order database", async (t) => {
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), "jacketgrid-invoice-"),
  );
  process.env.TURN_DATA = directory;
  const { seed } = await import("../scripts/seed");
  const { catalog, db, run, uid, orderById, tx, get } =
    await import("../lib/db");
  const { mutate, checkout, shopper, changeOrder, confirmPayment } =
    await import("../lib/commerce");
  const { manage } = await import("../lib/admin");
  seed();
  const bank = {
    beneficiary: "Test fixture",
    instructions: "Test bank instructions\nDO NOT PAY",
  };
  const sku = "T27-007-BLACK-M";
  run(
    "UPDATE products SET data=json_set(data,'$.unverified',json('false')) WHERE id='T27-007'",
  );
  run("UPDATE variants SET stock=40 WHERE sku=?", sku);
  function place() {
    const c = catalog();
    const guest = { owner: uid(), token: "", user: null };
    const address = {
      name: "Buyer <b> & Co",
      street: "27 Test Street",
      city: "Portland",
      state: "OR",
      country: "US" as const,
      zip: "97201",
    };
    mutate(guest, c, "add", { item: { sku, qty: 2 } });
    const { cart, quote } = shopper(guest, c, true);
    const input = {
      attempt: uid(),
      address,
      billing: { ...address, street: "12 Billing Street" },
      email: "buyer@example.test",
      phone: "5035550127",
      express: true,
      paymentMethod: "bank_transfer" as const,
      total: quote.total,
      expected: reviewedOrder(cart, quote),
    };
    const id = checkout(guest, input);
    assert.equal(checkout(guest, input), id);
    return id;
  }
  const status = (id: string) => orderById(id)!.invoiceStatus;
  await t.test(
    "duplicate checkout creates a single invoice and preserves the original totals",
    () => {
      const id = place();
      const o = orderById(id)!;
      assert.equal(o.snapshot.email, "buyer@example.test");
      assert.equal(status(id), "pending");
      const seller = o.invoiceSeller!;
      assert.throws(() =>
        renderInvoice(o, seller, { ...bank, instructions: "" }),
      );
      const mail = renderInvoice(o, seller, bank);
      assert(mail.text.includes("Test bank instructions\nDO NOT PAY"));
      assert(mail.text.includes("Transfer reference: " + id));
      assert(mail.text.includes("INV-" + id));
      assert(!mail.text.includes("Invalid Date"));
      assert(mail.text.includes("12 Billing Street"));
      assert(mail.text.includes("27 Test Street"));
      assert(mail.text.includes(sku));
      assert(mail.text.includes("Express shipping"));
      assert(
        mail.text.includes(
          "Amount due in USD  $" + (o.snapshot.quote.total / 100).toFixed(2),
        ),
      );
      assert(mail.html.includes("Buyer &lt;b&gt; &amp; Co"));
      assert(!mail.html.includes("Buyer <b>"));
      tx(() => manage("admin", { kind: "invoiceSent", id }));
      assert.equal(status(id), "sent");
      assert(orderById(id)?.invoiceSentAt);
      assert.throws(() =>
        tx(() => manage("admin", { kind: "invoiceSent", id })),
      );
      assert.equal(orderById(id)!.status, "Awaiting payment");
      assert.equal(orderById(id)!.paidAt, null);
      assert(
        !JSON.stringify([catalog(), o]).includes("Test bank instructions"),
      );
      assert.equal(
        get<{ n: number }>(
          "SELECT COUNT(*) n FROM invoice_mail WHERE order_id=?",
          id,
        )?.n,
        1,
      );
      o.snapshot.quote.total += 1;
      assert.throws(() => renderInvoice(o, seller, bank), /totals/);
    },
  );
  await t.test(
    "cancelled and settled orders cannot send requests for payment",
    async () => {
      const cancelled = place(),
        paid = place();
      tx(() => changeOrder(cancelled, "Cancelled", "admin"));
      tx(() => confirmPayment(paid, "admin", "REF-BANK-01"));
      assert.equal(status(cancelled), "stopped");
      assert.equal(status(paid), "stopped");
      for (const id of [cancelled, paid]) {
        assert.throws(() =>
          tx(() => manage("admin", { kind: "invoiceSent", id })),
        );
        assert.throws(
          () => renderInvoice(orderById(id)!, catalog().settings, bank),
          /payable/,
        );
      }
    },
  );
  db.close();
});
