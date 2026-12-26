// Restricted to the pinned JacketGrid store. No access to local order files.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { idFor } from "./ecom-catalog.mjs";
import { client, target, uuid } from "./ecom-target.mjs";

const columns =
  "id,store_id,order_number,payment_method,currency,total_amount,order_status,payment_status,invoice_status,invoice_sent_at,tracking_number,auto_invoice";
export async function syncOrders(api, pin, input) {
  const store = pin.store;
  if (
    !pin.verified ||
    !uuid(store) ||
    input.store !== store ||
    !pin.manifest ||
    pin.manifest !== input.manifest ||
    !Array.isArray(input.entries) ||
    input.entries.length > 100
  )
    throw Error("Order scope rejected");
  const records = [];
  async function request(method, params, body) {
    const q = new URLSearchParams({
      ...params,
      select: columns,
      ...(method === "POST" ? {} : { store_id: "eq." + store }),
    });
    const r = await api.send("/rest/v1/checkout_orders?" + q, {
      method,
      headers: {
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) throw Error("ECOM order request HTTP " + r.status);
    const rows = await r.json();
    if (!Array.isArray(rows) || rows.some((x) => x.store_id !== store))
      throw Error("Invalid store");
    return rows;
  }
  if (!input.entries.length) {
    if (process.argv[2] === "check") await request("GET", { limit: "0" });
    return { store, manifest: pin.manifest, records, errors: 0 };
  }
  let errors = 0;
  for (let i = 0; i < input.entries.length; i += 40) {
    const batch = input.entries.slice(i, i + 40);
    for (const e of batch) {
      if (
        !/^JG-[A-F0-9]{16}$/.test(e.id) ||
        e.remote !== idFor(store, "order", e.id) ||
        !Number.isSafeInteger(e.total) ||
        e.total <= 0
      )
        throw Error("Invalid order mapping");
    }
    const rows = await request("GET", {
      id: "in.(" + batch.map((e) => e.remote).join(",") + ")",
    });
    for (const e of batch) {
      try {
        let row = rows.find((x) => x.id === e.remote);
        const same = (x) =>
          x &&
          x.id === e.remote &&
          x.store_id === store &&
          x.order_number === e.id &&
          x.payment_method === "bank_transfer" &&
          x.currency === "USD" &&
          Math.round(x.total_amount * 100) === e.total &&
          x.auto_invoice === false;
        if (!row && e.cancel) {
          records.push({
            id: e.id,
            remote: e.remote,
            total: e.total,
            status: "cancelled",
            payment: "pending",
            tracking: "",
            sent: null,
          });
          continue;
        }
        if (!row) {
          const o = e.create;
          if (
            !same(o) ||
            o.order_status !== "pending_payment" ||
            o.payment_status !== "pending" ||
            o.invoice_status !== "not_sent" ||
            !o.line_items?.length ||
            o.line_items.some(
              (l) => l.product_id !== idFor(store, "sku", l.sku),
            )
          )
            throw Error("Missing or invalid new order");
          [row] = await request("POST", {}, o);
        }
        if (!same(row)) throw Error("Order changed");
        if (e.cancel && row.order_status !== "cancelled") {
          if (
            !["pending", "failed"].includes(row.payment_status) ||
            row.order_status !== "pending_payment"
          )
            throw Error("Manual review required for cancellation");
          [row] = await request(
            "PATCH",
            {
              id: "eq." + e.remote,
              order_number: "eq." + e.id,
              order_status: "eq.pending_payment",
              payment_status: "eq." + row.payment_status,
              auto_invoice: "eq.false",
            },
            { order_status: "cancelled" },
          );
          if (!same(row) || row.order_status !== "cancelled")
            throw Error("Concurrent cancellation");
        }
        records.push({
          id: e.id,
          remote: e.remote,
          total: e.total,
          status: row.order_status,
          payment: row.payment_status,
          tracking: row.tracking_number || "",
          sent: row.invoice_status === "sent" ? row.invoice_sent_at : null,
        });
      } catch {
        errors++;
      }
    }
  }
  return { store, manifest: pin.manifest, records, errors };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const pin = JSON.parse(
      readFileSync(process.env.STATE_DIRECTORY + "/jacketgrid.json", "utf8"),
    );
    const api = client(
      readFileSync(process.env.CREDENTIALS_DIRECTORY + "/key", "utf8").trim(),
    );
    if (!pin.verified || pin.store !== input.store)
      throw Error("Invalid mapping");
    if (process.argv[2] === "check") input.entries = [];
    if (input.entries.length || process.argv[2] === "check")
      await target(api, pin.store);
    const result = await syncOrders(api, pin, input);
    process.stdout.write(JSON.stringify(result));
    if (result.errors) {
      console.error(
        "JacketGrid orders requiring retry or review:",
        result.errors,
      );
      process.exitCode = 1;
    }
  } catch {
    console.error(
      "JacketGrid ECOM order verification failed. Check the connection and pinned store.",
    );
    process.exitCode = 1;
  }
}
