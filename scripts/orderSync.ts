// Local half of the JacketGrid order bridge. This process has no network or
// Supabase credentials. Only orders from the manual bank-invoice flow qualify.
import { readFileSync } from "node:fs";
import { all, doc, get, orderById, put, run, tx, log } from "../lib/db";
import { changeOrder, confirmPayment } from "../lib/commerce";
import { embroiderySummary, type Address, type Order } from "../lib/model";
import { idFor, hash } from "../deploy/ecom-catalog.mjs";
import { uuid } from "../deploy/ecom-target.mjs";
import { z } from "zod";

const dollars = (n: number) => n / 100;
function address(a: Address) {
  return {
    full_name: a.name,
    address_line_1: a.street,
    address_line_2: a.unit || "",
    city: a.city,
    state: a.state,
    postal_code: a.zip,
    country: "United States",
    country_code: a.country,
  };
}
export function orderPayload(o: Order, store: string) {
  const s = o.snapshot,
    q = s.quote;
  const subtotal = q.subtotal + q.fees;
  if (
    !uuid(store) ||
    !/^JG-[A-F0-9]{16}$/.test(o.id) ||
    s.paymentMethod !== "bank_transfer" ||
    s.currency !== "USD" ||
    q.currency !== "USD" ||
    !q.lines.length ||
    q.total <= 0 ||
    subtotal - q.discount + q.shipping + q.tax !== q.total ||
    q.lines.reduce((n, l) => n + (l.price + l.fee) * l.qty, 0) !== subtotal
  )
    throw Error("Check bank order totals.");
  return {
    id: idFor(store, "order", o.id),
    store_id: store,
    order_number: o.id,
    created_at: o.created.replace(" ", "T") + "Z",
    customer_name: s.address.name,
    customer_email: s.email,
    customer_phone: s.phone || null,
    billing_address: address(s.billing),
    delivery_address: address(s.address),
    line_items: q.lines.map((l) => {
      const amount = l.price + l.fee;
      return {
        product_id: idFor(store, "sku", l.sku),
        title: [
          l.name,
          l.color,
          l.size,
          l.custom && "Embroidery " + embroiderySummary(l.custom),
        ]
          .filter(Boolean)
          .join(" / "),
        sku: l.sku,
        price: dollars(amount),
        quantity: l.qty,
        currency: "USD",
        line_subtotal: dollars(amount * l.qty),
        product_url:
          "https://jacketgrid.com/products/" +
          l.slug +
          "?variant=" +
          encodeURIComponent(l.sku),
        image: l.image.startsWith("/")
          ? "https://jacketgrid.com" + l.image
          : null,
        attributes: {
          color: l.color,
          size: l.size,
          embroidery: l.custom ? embroiderySummary(l.custom) : "",
          embroidery_per_unit: dollars(l.fee),
        },
      };
    }),
    subtotal: dollars(subtotal),
    discount_amount: dollars(q.discount),
    shipping_amount: dollars(q.shipping),
    tax_amount: dollars(q.tax),
    tax_rate:
      subtotal > q.discount
        ? Math.round((q.tax * 10000) / (subtotal - q.discount)) / 100
        : 0,
    total_amount: dollars(q.total),
    currency: "USD",
    market: "US",
    locale: "en",
    delivery_method: q.express ? "Express" : "Standard",
    form_data: {
      source: "jacketgrid.com",
      transfer_reference: o.id,
      delivery_estimate: q.eta,
      discount_code: q.code || "",
    },
    payment_method: "bank_transfer",
    payment_status: "pending",
    order_status: "pending_payment",
    auto_invoice: false,
    invoice_status: "not_sent",
  };
}
type Link = { store: string; manifest: string };
function binding() {
  const link = doc<Link | null>("ecom", "binding", null);
  if (
    !link ||
    !uuid(link.store) ||
    doc("config", "store", { domain: "" }).domain !== "https://jacketgrid.com"
  )
    throw Error("Invalid JacketGrid binding");
  const skus = all<{ sku: string }>("SELECT sku FROM variants");
  if (
    hash(
      JSON.stringify(skus.map((v) => idFor(link.store, "sku", v.sku)).sort()),
    ) !== link.manifest
  )
    throw Error("Catalog changed");
  return link;
}
export function pendingOrders() {
  const { store, manifest } = binding();
  const active = all<{
    id: string;
    linked: string | null;
  }>(`SELECT o.id,d.data linked FROM invoice_mail i
 JOIN orders o ON i.order_id=o.id LEFT JOIN documents d ON d.kind='order-link' AND d.id=o.id
 WHERE o.status NOT IN ('Refunded','Exchanged') AND (o.status!='Delivered' OR o.created>=datetime('now','-180 days')) AND (o.status!='Cancelled' OR d.data IS NOT NULL)
 AND coalesce(json_extract(d.data,'$.closed'),0)=0
 ORDER BY coalesce(json_extract(d.data,'$.checked'),0),o.rowid LIMIT 100`);
  const entries = active.map(({ id, linked }) => {
    const o = orderById(id)!;
    const prior = linked ? JSON.parse(linked) : null;
    const remote = idFor(store, "order", id);
    if (prior && prior.id !== remote) throw Error("Order mapping changed");
    put("order-link", id, {
      id: remote,
      checked: Date.now(),
      created: !!prior?.created,
    });
    return {
      id,
      remote,
      total: o.snapshot.quote.total,
      cancel: o.status === "Cancelled",
      ...(!prior?.created && o.status === "Awaiting payment"
        ? { create: orderPayload(o, store) }
        : {}),
    };
  });
  return { store, manifest, entries };
}
const report = z.object({
  store: z.string(),
  manifest: z.string(),
  records: z
    .array(
      z.object({
        id: z.string().regex(/^JG-[A-F0-9]{16}$/),
        remote: z.uuid(),
        total: z.number().int().positive(),
        payment: z.enum(["pending", "failed", "paid", "refunded"]),
        status: z.enum([
          "pending_payment",
          "paid",
          "ready_to_ship",
          "processing",
          "shipped",
          "completed",
          "cancelled",
        ]),
        sent: z.string().nullable(),
        tracking: z.string().max(200),
      }),
    )
    .max(100),
});
export function applyOrderUpdates(raw: unknown) {
  const result = report.parse(raw);
  const { store, manifest } = binding();
  if (result.store !== store || result.manifest !== manifest)
    throw Error("Wrong order scope");
  const actor = "ECOM";
  for (const r of result.records) {
    const o = orderById(r.id);
    if (
      !o?.invoiceStatus ||
      r.remote !== idFor(store, "order", r.id) ||
      o.snapshot.quote.total !== r.total ||
      o.snapshot.paymentMethod !== "bank_transfer" ||
      !get("SELECT 1 FROM documents WHERE kind='order-link' AND id=?", r.id)
    )
      throw Error("Order mismatch");
    if (o.status === "Cancelled") {
      if (r.status === "cancelled" && r.payment !== "paid")
        put("order-link", r.id, {
          id: r.remote,
          created: true,
          checked: Number.MAX_SAFE_INTEGER,
          closed: true,
        });
      else if (r.payment === "paid")
        console.error("Review a payment for a cancelled order.");
      continue;
    }
    if (
      r.sent &&
      o.invoiceStatus === "pending" &&
      Number.isFinite(Date.parse(r.sent))
    ) {
      run(
        "UPDATE invoice_mail SET status='sent',sent_at=? WHERE order_id=? AND status='pending'",
        new Date(r.sent).toISOString().slice(0, 19).replace("T", " "),
        r.id,
      );
      log("admin", actor, r.id, { kind: "invoiceSent" });
    }
    if (
      r.status === "cancelled" &&
      (r.payment === "pending" || r.payment === "failed") &&
      o.status === "Awaiting payment"
    ) {
      changeOrder(r.id, "Cancelled", actor);
    } else if (r.payment === "paid" && r.status !== "cancelled") {
      if (o.status === "Awaiting payment")
        confirmPayment(r.id, actor, "ECOM-" + r.remote);
      const state = orderById(r.id)!.status;
      if (
        ["Processing", "Shipped"].includes(state) &&
        ["shipped", "completed"].includes(r.status) &&
        r.tracking.trim()
      )
        changeOrder(r.id, "Shipped", actor, r.tracking);
      if (r.status === "completed" && orderById(r.id)!.status === "Shipped")
        changeOrder(r.id, "Delivered", actor);
    } else if (r.payment === "refunded" && o.paidAt && !o.refundedAt) {
      changeOrder(
        r.id,
        "Refunded",
        actor,
        "",
        false,
        "ECOM-REFUND-" + r.remote,
      );
    }
    put("order-link", r.id, {
      id: r.remote,
      created: true,
      checked: Date.now(),
      closed: r.status === "cancelled" && r.payment !== "paid",
    });
  }
}
if (process.argv[1]?.endsWith("orderSync.ts")) {
  try {
    if (process.argv[2] === "check") {
      const { store, manifest } = binding();
      process.stdout.write(JSON.stringify({ store, manifest, entries: [] }));
    } else if (process.argv[2] === "export")
      process.stdout.write(JSON.stringify(tx(pendingOrders)));
    else if (process.argv[2] === "apply") {
      const payload = JSON.parse(readFileSync(0, "utf8"));
      tx(() => applyOrderUpdates(payload));
      console.log(
        "JacketGrid order sync verified",
        payload.records.length,
        "records",
      );
    } else throw Error("Invalid action");
  } catch {
    console.error(
      "JacketGrid local order check failed. No customer details logged.",
    );
    process.exitCode = 1;
  }
}
