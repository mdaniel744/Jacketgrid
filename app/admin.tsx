"use client";
import { useState, useEffect } from "react";
import {
  type Catalog,
  type Product,
  type Order,
  type Address,
  type Service,
  type Inquiry,
  type Review,
  type Coupon,
  paymentLabels,
  embroiderySummary,
  money,
  slug,
} from "../lib/model";
import { api } from "./client";
import { ManualInvoice } from "./manualInvoice";
import { Logout } from "./checkout";
import { LetterPhoto } from "./stitch";
import "./adminSeo.css";
import "./adminOrders.css";
type Data = {
  catalog: Catalog;
  sources: Record<string, string>;
  orders: Order[];
  service: Service[];
  inquiry: Inquiry[];
  review: Review[];
  coupons: Coupon[];
  audit: { type: string; ref: string; created: string; data: string }[];
};
type Save = (
  kind: string,
  id: string,
  value: unknown,
  extra?: object,
  confirmation?: string,
) => Promise<void>;
const tabs = [
  "Overview",
  "Catalog",
  "Stock",
  "Orders",
  "Returns",
  "Discounts",
  "Inquiries",
  "Reviews",
  "Merchandising",
  "Navigation",
  "Policies",
  "Settings",
  "Teams & vehicles",
  "Collections",
  "Embroidery",
  "Audit",
];
export function Admin({ data: d }: { data: Data }) {
  const [tab, set] = useState("Overview"),
    [note, message] = useState(""),
    [busy, wait] = useState(false),
    c = d.catalog;
  useEffect(() => {
    const saved = sessionStorage.getItem("adminTab");
    if (saved && tabs.includes(saved)) set(saved);
    sessionStorage.removeItem("adminTab");
  }, []);
  const low = c.products.flatMap((p) => p.variants.filter((v) => v.stock < 3));
  const save: Save = async (kind, id, value, extra = {}, confirmation) => {
    if (busy || !confirm(confirmation ?? "Save changes to " + id + "?")) return;
    wait(true);
    try {
      await api({ action: "admin", kind, id, value, ...extra });
      message("Saved. Refreshing data…");
      sessionStorage.setItem("adminTab", tab);
      location.reload();
    } catch (e) {
      message((e as Error).message);
      wait(false);
    }
  };
  const cfg = {
    Merchandising: ["hero", "heroImage", "heroLink", "banner", "edit", "home"],
    Navigation: ["nav"],
    Settings: [
      "brand",
      "legal",
      "logo",
      "domain",
      "accent",
      "locale",
      "currency",
      "zone",
      "contact",
      "phone",
      "address",
      "shipsFrom",
      "supportHours",
      "profileConfirmed",
      "threshold",
      "standard",
      "express",
      "embroidery",
      "returnDays",
      "mailDays",
      "refundDays",
      "taxConfigured",
      "tax",
    ],
  } as Record<string, string[]>;
  return (
    <div className="admin">
      <div className="row between">
        <h1>Store admin</h1>
        <Logout />
      </div>
      <p>Enter prices in cents and tax rates in basis points.</p>
      <div className="chips">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              set(t);
              message("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {note && (
        <button className="toast" role="status" onClick={() => message("")}>
          {note} ×
        </button>
      )}
      <h2>{tab}</h2>
      {tab === "Overview" && (
        <>
          <OrderMetrics orders={d.orders} settings={c.settings} />
          <div className="chips">
            <button onClick={() => set("Orders")}>Manage orders</button>
            <button onClick={() => set("Catalog")}>
              {c.products.filter((p) => p.status === "published").length}{" "}
              published designs
            </button>
            <button onClick={() => set("Stock")}>
              {low.length} SKUs below 3
            </button>
          </div>
          <h3>Export CSV</h3>
          <div className="chips">
            {["products", "variants", "orders"].map((k) => (
              <a key={k} href={"/api/export?type=" + k}>
                {k} ↓
              </a>
            ))}
          </div>
        </>
      )}
      {["Catalog", "Stock"].includes(tab) && (
        <Editor d={d} save={save} stock={tab === "Stock"} />
      )}
      {tab === "Orders" && (
        <OrderList
          orders={d.orders}
          save={save}
          locale={c.settings.locale}
          busy={busy}
        />
      )}
      {tab === "Reviews" && (
        <>
          {!d.review.length && <p>No submitted reviews.</p>}
          {d.review.map((x) => (
            <div key={x.id}>
              <p>
                {x.product} · {x.body}
              </p>
              <button
                className="under"
                onClick={() => save("review", x.id, !x.approved)}
              >
                {x.approved ? "Hide" : "Publish"}
              </button>
            </div>
          ))}
        </>
      )}
      {(tab === "Returns" || tab === "Inquiries") && (
        <>
          {!(tab === "Returns" ? d.service : d.inquiry).length && (
            <p>No requests yet.</p>
          )}
          {(tab === "Returns" ? d.service : d.inquiry).map((x) => (
            <div key={x.id}>
              <p>
                {"email" in x
                  ? [x.topic, x.orderRef, x.email, x.message]
                      .filter(Boolean)
                      .join(" · ")
                  : x.order + " · " + x.type + " · " + x.note}
              </p>
              <label>
                Status
                <select
                  value={x.status}
                  onChange={(e) =>
                    save(
                      "email" in x ? "inquiry" : "service",
                      x.id,
                      e.target.value,
                    )
                  }
                >
                  {["Open", "In review", "Approved", "Declined", "Closed"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
          ))}
        </>
      )}
      {tab === "Discounts" &&
        [...d.coupons, { code: "", percent: 10, enabled: true }].map((x) => (
          <form
            key={x.code}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                code = String(f.get("code")).toUpperCase();
              save("coupon", code, {
                code,
                percent: Number(f.get("percent")),
                enabled: f.has("enabled"),
              });
            }}
          >
            <div className="pair">
              <label>
                Code
                <input
                  name="code"
                  defaultValue={x.code}
                  readOnly={!!x.code}
                  required
                />
              </label>
              <label>
                Percent
                <input
                  name="percent"
                  defaultValue={x.percent}
                  type="number"
                  min="1"
                  max="100"
                />
              </label>
            </div>
            <label className="check">
              <input
                name="enabled"
                type="checkbox"
                defaultChecked={x.enabled}
              />
              Active
            </label>
            <button className="btn">
              {x.code ? "Update coupon" : "Create coupon"}
            </button>
          </form>
        ))}
      {cfg[tab] && (
        <form
          key={tab}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              value = { ...c.settings } as Record<string, unknown>;
            for (const k of cfg[tab]) {
              const v = String(f.get(k));
              value[k] = Array.isArray(value[k])
                ? v
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                : typeof value[k] === "number"
                  ? Number(v)
                  : typeof value[k] === "boolean"
                    ? f.has(k)
                    : v;
            }
            save("store", "store", value);
          }}
        >
          <p>
            Keep list values comma-separated. Edit the order or remove items to
            hide them. The banner supports {"{threshold}"}. Hero images must be
            local.
          </p>
          {tab === "Settings" && (
            <p>
              {c.settings.profileConfirmed
                ? "Business details are visible to customers."
                : "JacketGrid displays its published contact details. Draft changes and support hours stay private until you confirm them."}{" "}
              Enter your business name, full address, monitored email, phone and
              hours with time zone. Verify them before checking the confirmation
              box. The same details appear across the store. Set prices in
              cents.
            </p>
          )}
          {cfg[tab].map((k) => {
            const v = c.settings[k as keyof typeof c.settings];
            return (
              <label key={k}>
                {(
                  {
                    legal: "Legal business name",
                    contact: "Public support email",
                    phone: "Public phone",
                    address: "Business address (include country)",
                    shipsFrom: "Shipping origin (include country)",
                    supportHours: "Support hours and time zone",
                    profileConfirmed: "Business details verified by owner",
                    returnDays:
                      "Return request window (calendar days from delivery)",
                    mailDays: "Mail within (calendar days from approval)",
                    refundDays:
                      "Refund processing (business days after receipt)",
                    threshold: "Free standard shipping threshold (cents)",
                    standard: "Standard shipping (cents)",
                    express: "Express shipping (cents)",
                  } as Record<string, string>
                )[k] || k}
                {typeof v === "boolean" ? (
                  <input name={k} type="checkbox" defaultChecked={v} />
                ) : (
                  <input
                    name={k}
                    defaultValue={String(v)}
                    type={typeof v === "number" ? "number" : "text"}
                  />
                )}
              </label>
            );
          })}
          <button className="btn">Save {tab}</button>
        </form>
      )}
      {tab === "Policies" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(
              "policies",
              "policies",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <p>
            Introductory copy for customer pages. Shipping prices, return
            deadlines and business details are managed in Settings. Review the
            full pages after changes.
          </p>
          {Object.entries(c.policies).map(([k, v]) => (
            <label key={k}>
              {k}
              <textarea name={k} defaultValue={v} />
            </label>
          ))}
          <button className="btn">Save policies</button>
        </form>
      )}
      {tab === "Teams & vehicles" &&
        [
          ...c.themes,
          {
            key: "NEW",
            team: "New team",
            series: "",
            make: "",
            model: "",
            competitor: { alias: "", name: "", number: 0 },
            motif: "",
          },
        ].map((t) => (
          <details key={t.key}>
            <summary>{t.team}</summary>
            <JsonEdit
              value={t}
              action={(v) =>
                save("theme", String((v as { key: string }).key), v)
              }
            />
          </details>
        ))}
      {tab === "Collections" && (
        <JsonEdit
          value={c.collections}
          action={(v) => save("collections", "collections", v)}
        />
      )}
      {tab === "Embroidery" && (
        <JsonEdit value={c.rules} action={(v) => save("rules", "rules", v)} />
      )}
      {tab === "Audit" && (
        <div className="scroller">
          <table>
            <tbody>
              {d.audit.map((x, i) => (
                <tr key={i}>
                  <td>{x.created}</td>
                  <td>{x.type}</td>
                  <td>{x.ref}</td>
                  <td>{x.data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
const orderTransitions: Record<string, string[]> = {
  Processing: ["Shipped", "Refunded"],
  Shipped: ["Delivered", "Refunded"],
  Delivered: ["Exchanged", "Refunded"],
  Exchanged: ["Refunded"],
};
function OrderMetrics({
  orders,
  settings,
}: {
  orders: Order[];
  settings: Catalog["settings"];
}) {
  const current = orders.filter((o) => o.snapshot.paymentMethod);
  const pending = current.filter((o) => o.status === "Awaiting payment");
  const paid = current.filter(
    (o) =>
      o.paidAt && !o.refundedAt && Object.hasOwn(orderTransitions, o.status),
  );
  // Use the original checkout currency even if the store has changed since.
  const amounts = new Map<string, number>();
  for (const {
    snapshot: { currency, quote },
  } of paid)
    amounts.set(currency, (amounts.get(currency) ?? 0) + quote.total);
  if (!amounts.size) amounts.set(settings.currency, 0);
  return (
    <>
      <div className="metrics orderMetrics">
        <div>
          {current.length}
          <small>Customer orders</small>
        </div>
        <div>
          {pending.length}
          <small>Awaiting payment</small>
          <small>
            {pending.filter((o) => o.invoiceStatus === "pending").length}{" "}
            invoices to email
          </small>
        </div>
        <div>
          {paid.length}
          <small>Paid orders</small>
        </div>
        <div>
          {[...amounts].map(([currency, amount]) => (
            <div key={currency}>
              {money(amount, { currency, locale: settings.locale })} {currency}
            </div>
          ))}
          <small>Net payments received</small>
        </div>
      </div>
      <small>
        Paid totals include shipping and tax. They exclude unpaid, cancelled,
        refunded and simulated orders.
      </small>
    </>
  );
}
function OrderAddress({ address: a }: { address: Address }) {
  return (
    <address>
      {a.name}
      <br />
      {a.street} {a.unit}
      <br />
      {a.city}, {a.state} {a.zip}
      <br />
      {a.country}
    </address>
  );
}
function ReceiptReference({ refund = false }: { refund?: boolean }) {
  return (
    <>
      <label>
        {refund ? "Refund reference" : "Payment reference"}
        <input
          type="text"
          name="reference"
          minLength={4}
          maxLength={100}
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onInput={(e) => {
            const value = e.currentTarget.value.trim();
            e.currentTarget.setCustomValidity(
              /^\d{13,19}$/.test(value.replace(/[\s./_-]/g, ""))
                ? "Use the provider's transaction ID. Never enter a card number."
                : value && !/^[a-z0-9][a-z0-9./_-]{3,99}$/i.test(value)
                  ? "Start with a letter or number. Use 4 to 100 letters, numbers, periods, slashes, underscores or hyphens."
                  : "",
            );
          }}
          placeholder={
            refund ? "External refund ID" : "External transaction ID"
          }
        />
      </label>
      <small>
        Enter only the transaction reference. Never enter a card number,
        security code, password or private key.
      </small>
    </>
  );
}
function OrderActions({
  order,
  save,
  busy,
  total,
}: {
  order: Order;
  save: Save;
  busy: boolean;
  total: string;
}) {
  const [next, select] = useState("");
  const {
    id,
    status,
    snapshot: { paymentMethod },
  } = order;
  if (!paymentMethod) return <p>This simulated order is read-only.</p>;
  if (status === "Awaiting payment")
    return (
      <>
        <ManualInvoice
          order={order}
          busy={busy}
          markSent={() =>
            save(
              "invoiceSent",
              id,
              {},
              {},
              "Confirm you emailed invoice INV-" +
                id +
                " and the transfer instructions to " +
                order.snapshot.email +
                "? Payment will still be pending.",
            )
          }
        />
        <form
          className="receivePayment"
          onSubmit={(e) => {
            e.preventDefault();
            const reference = String(
              new FormData(e.currentTarget).get("reference"),
            ).trim();
            save(
              "confirmPayment",
              id,
              { reference },
              {},
              "Confirm that the full " +
                total +
                " for " +
                id +
                " has settled by " +
                paymentLabels[paymentMethod] +
                "? This will release the order for processing.",
            );
          }}
        >
          <h3>Verify payment</h3>
          <p>
            Check your payment provider for the full {total} before confirming.
            This records a receipt and moves the order to processing.
          </p>
          <ReceiptReference />
          <button disabled={busy} className="btn">
            Confirm payment received
          </button>
        </form>
        <button
          className="under cancelUnpaid"
          type="button"
          disabled={busy}
          onClick={() =>
            save(
              "order",
              id,
              { status: "Cancelled", tracking: "", restock: false },
              {},
              "Cancel unpaid order " +
                id +
                " and release all reserved stock? Check for incoming funds first.",
            )
          }
        >
          Cancel unpaid order
        </button>
      </>
    );
  const choices = orderTransitions[status];
  if (!choices?.length) return null;
  return (
    <form
      className="manageShipment"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const tracking = String(
          form.get("tracking") ?? order.tracking ?? "",
        ).trim();
        const refund = next === "Refunded";
        save(
          "order",
          id,
          {
            status: next,
            tracking,
            restock: form.has("restock"),
            ...(refund
              ? { reference: String(form.get("reference")).trim() }
              : {}),
          },
          {},
          refund
            ? "Confirm that you already refunded the full " +
                total +
                " for " +
                id +
                " through your provider?"
            : "Mark order " + id + " as " + next + "?",
        );
      }}
    >
      <h3>Fulfillment</h3>
      <label>
        Update status
        <select
          name="status"
          required
          value={next}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Select next status</option>
          {choices.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {next === "Shipped" && (
        <label>
          Tracking number
          <input
            name="tracking"
            required
            maxLength={140}
            defaultValue={order.tracking}
          />
        </label>
      )}
      {next === "Refunded" && (
        <>
          <p>
            First refund {total} through the original payment provider. This
            records the completed full refund only.
          </p>
          <ReceiptReference refund />
        </>
      )}
      {["Exchanged", "Refunded"].includes(next) && !order.restocked && (
        <label className="check">
          <input type="checkbox" name="restock" />
          Return all units to stock if received in sellable condition
        </label>
      )}
      <button className="btn" disabled={busy || !next}>
        Update order
      </button>
    </form>
  );
}
function OrderList({
  orders,
  save,
  busy,
  locale,
}: {
  orders: Order[];
  save: Save;
  busy: boolean;
  locale: string;
}) {
  const [query, search] = useState(""),
    [status, filter] = useState("");
  const needle = query.trim().toLowerCase();
  const rows = orders.filter((o) => {
    const s = o.snapshot;
    if (
      status === "invoice"
        ? o.invoiceStatus !== "pending"
        : status && status !== (s.paymentMethod ? o.status : "Simulated")
    )
      return false;
    return (
      !needle ||
      [
        o.id,
        s.address.name,
        s.email,
        s.phone,
        o.tracking,
        o.paymentReference,
        o.refundReference,
        ...s.quote.lines.map((l) => l.sku),
      ].some((v) => v?.toLowerCase().includes(needle))
    );
  });
  if (!orders.length) return <p>No orders yet.</p>;
  return (
    <div className="orderList">
      <div className="orderTools">
        <label>
          Search orders
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Order ID, customer, SKU, tracking or transaction reference"
          />
        </label>
        <label>
          Order status
          <select value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">All orders</option>
            <option value="invoice">
              Invoice to email (
              {orders.filter((o) => o.invoiceStatus === "pending").length})
            </option>
            {[
              "Awaiting payment",
              ...Object.keys(orderTransitions),
              "Refunded",
              "Cancelled",
              "Simulated",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {!rows.length && <p>No orders match your search.</p>}
      {rows.map((o) => {
        const {
          paymentMethod,
          address,
          billing,
          currency,
          quote: q,
          email,
          phone,
        } = o.snapshot;
        const amount = (value: number) => money(value, { locale, currency });
        const total = amount(q.total) + " " + currency;
        const method = paymentMethod
          ? paymentLabels[paymentMethod]
          : "Legacy simulation";
        return (
          <details className="adminOrder" key={o.id}>
            <summary>
              <span>
                {o.id}
                <small>{o.created}</small>
              </span>
              <span>
                {address.name}
                <small>
                  {o.invoiceStatus === "pending"
                    ? "Invoice to email"
                    : o.invoiceStatus === "sent"
                      ? "Invoice emailed"
                      : method}
                </small>
              </span>
              <span
                className="orderState"
                data-state={paymentMethod ? o.status : "Simulated"}
              >
                {paymentMethod ? o.status : "Simulated"}
              </span>
              <strong>{total}</strong>
            </summary>
            <div className="orderDetails">
              <div>
                <h3>Customer</h3>
                <span>{email}</span>
                {phone && <div>{phone}</div>}
                <div className="pair">
                  <div>
                    <h3>Shipping address</h3>
                    <OrderAddress address={address} />
                  </div>
                  <div>
                    <h3>Billing address</h3>
                    <OrderAddress address={billing || address} />
                  </div>
                </div>
                <h3>Order items</h3>
                {q.lines.map((line, i) => (
                  <div className="suggest" key={i}>
                    <span className="orderPreview">
                      <LetterPhoto
                        id={line.id}
                        shot={{
                          alt: line.name,
                          title: line.name + " · " + line.color,
                          src: line.image,
                        }}
                        custom={line.custom}
                      />
                    </span>
                    <div>
                      {line.name}
                      <small>{line.sku}</small>
                      <small>
                        {line.color} / {line.size} × {line.qty}
                      </small>
                      {line.custom && (
                        <small>
                          {embroiderySummary(line.custom)} · +
                          {amount(line.fee * line.qty)}
                        </small>
                      )}
                    </div>
                    <strong>
                      {amount((line.price + line.fee) * line.qty)}
                    </strong>
                  </div>
                ))}
                <div className="totals">
                  <div className="row between">
                    Merchandise <strong>{amount(q.subtotal)}</strong>
                  </div>
                  {!!q.fees && (
                    <div className="row between">
                      Embroidery <strong>{amount(q.fees)}</strong>
                    </div>
                  )}
                  {!!q.discount && (
                    <div className="row between">
                      Discount {q.code}
                      <strong>−{amount(q.discount)}</strong>
                    </div>
                  )}
                  <div className="row between">
                    {q.express ? "Express" : "Standard"} shipping{" "}
                    <strong>{amount(q.shipping)}</strong>
                  </div>
                  <div className="row between">
                    Tax <strong>{amount(q.tax)}</strong>
                  </div>
                  <div className="row between">
                    Order total <strong>{total}</strong>
                  </div>
                </div>
              </div>
              <div>
                <h3>Payment and shipping</h3>
                <dl>
                  <dt>Method</dt>
                  <dd>{method}</dd>
                  <dt>Status</dt>
                  <dd>{o.status}</dd>
                  {o.paidAt && (
                    <>
                      <dt>Paid on</dt>
                      <dd>{o.paidAt}</dd>
                    </>
                  )}
                  {o.paymentReference && (
                    <>
                      <dt>Payment reference</dt>
                      <dd>{o.paymentReference}</dd>
                    </>
                  )}
                  {o.refundedAt && (
                    <>
                      <dt>Refunded on</dt>
                      <dd>{o.refundedAt}</dd>
                    </>
                  )}
                  {o.refundReference && (
                    <>
                      <dt>Refund reference</dt>
                      <dd>{o.refundReference}</dd>
                    </>
                  )}
                  {o.tracking && (
                    <>
                      <dt>Tracking number</dt>
                      <dd>{o.tracking}</dd>
                    </>
                  )}
                  {!!o.restocked && (
                    <>
                      <dt>Inventory</dt>
                      <dd>Returned to stock</dd>
                    </>
                  )}
                </dl>
                <OrderActions order={o} save={save} busy={busy} total={total} />
                <a className="under" href={"/order/" + o.id}>
                  Order history
                </a>
              </div>
            </div>
          </details>
        );
      })}
    </div>
  );
}
function JsonEdit({
  value,
  action,
}: {
  value: unknown;
  action: (v: unknown) => void;
}) {
  const [v, set] = useState(JSON.stringify(value, null, 2));
  return (
    <>
      <label>
        Structured settings (JSON)
        <textarea rows={14} value={v} onChange={(e) => set(e.target.value)} />
      </label>
      <button
        className="btn"
        onClick={() => {
          try {
            action(JSON.parse(v));
          } catch {
            alert("Check the JSON format.");
          }
        }}
      >
        Save settings
      </button>
    </>
  );
}
function Editor({ d, save, stock }: { d: Data; save: Save; stock: boolean }) {
  const c = d.catalog,
    [prod, set] = useState(c.products[0]),
    [tagText, editTags] = useState((prod.tags ?? []).join(", ")),
    [uploading, setUploading] = useState(false),
    [reason, why] = useState(""),
    [source, ref] = useState(d.sources[prod.id] || ""),
    [color, select] = useState(prod.colors[0]),
    [raw, write] = useState("");
  function patch(x: Partial<Product>) {
    set((current) => ({ ...current, ...x }));
  }
  function choose(p: Product) {
    set(p);
    editTags((p.tags ?? []).join(", "));
    ref(d.sources[p.id] || "");
    select(p.colors[0]);
    write("");
    why("");
  }
  function duplicate(blank = false) {
    const id = "T27-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    choose({
      ...prod,
      id,
      name: blank ? "New design" : prod.name + " copy",
      tags: blank ? [] : prod.tags,
      focusKeyphrase: blank ? "" : prod.focusKeyphrase,
      slug: "draft-" + slug(id),
      unverified: true,
      status: "draft",
      variants: prod.variants.map((v) => ({
        ...v,
        sku: id + "-" + slug(v.color + "-" + v.size).toUpperCase(),
        stock: 0,
      })),
    });
  }
  const old = c.products.find((x) => x.id === prod.id);
  const pageTitle = (prod.seo.trim() || prod.name) + " | " + c.settings.brand;
  const media = prod.media[color];
  function replace(shots: typeof media) {
    patch({ media: { ...prod.media, [color]: shots } });
  }
  function updateShot(index: number, change: Partial<(typeof media)[number]>) {
    replace(
      media.map((shot, i) => (i === index ? { ...shot, ...change } : shot)),
    );
  }
  function updateTags(value: string) {
    editTags(value);
    patch({
      tags: value
        .split(",")
        .map((tag) => tag.trim().replace(/\s+/gu, " "))
        .filter(Boolean),
    });
  }
  return (
    <>
      <label>
        Design
        <select
          value={prod.id}
          disabled={uploading}
          onChange={(e) =>
            choose(c.products.find((x) => x.id === e.target.value)!)
          }
        >
          {!old && <option value={prod.id}>{prod.name}</option>}
          {c.products.map((p) => (
            <option value={p.id} key={p.id}>
              {p.id} · {p.name} ({p.status})
            </option>
          ))}
        </select>
      </label>
      {!stock && (
        <>
          <div className="chips">
            <button disabled={uploading} onClick={() => duplicate(true)}>
              New from template
            </button>
            <button disabled={uploading} onClick={() => duplicate()}>
              Duplicate
            </button>
          </div>
          <div className="formgrid">
            {(
              [
                "name",
                "slug",
                "material",
                "fit",
                "format",
                "care",
                "pockets",
              ] as const
            )
              .filter((k) => k in prod)
              .map((k) => (
                <label key={k}>
                  {k}
                  <input
                    value={prod[k]}
                    onChange={(e) => patch({ [k]: e.target.value })}
                  />
                </label>
              ))}
            {Object.entries({
              theme: c.themes.map((t) => t.key),
              category: c.categories.map((x) => x.key),
              status: ["draft", "published", "archived"],
            }).map(([k, vs]) => (
              <label key={k}>
                {k}
                <select
                  value={String(prod[k as keyof Product])}
                  onChange={(e) => patch({ [k]: e.target.value })}
                >
                  {vs.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
            <label className="check">
              <input
                type="checkbox"
                checked={prod.unverified}
                onChange={(e) => patch({ unverified: e.target.checked })}
              />
              Product rights pending · excluded from feeds
            </label>
            <label>
              Private source / authorization
              <input value={source} onChange={(e) => ref(e.target.value)} />
            </label>
          </div>
          <section className="catalogSeo">
            <h3>Product copy</h3>
            <label>
              Short description
              <textarea
                rows={2}
                maxLength={250}
                value={prod.intro}
                onChange={(e) => patch({ intro: e.target.value })}
              />
            </label>
            <label>
              Full description
              <textarea
                rows={5}
                maxLength={4000}
                value={prod.description}
                onChange={(e) => patch({ description: e.target.value })}
              />
            </label>
            <h3>Search listing</h3>
            <label>
              Focus keyphrase
              <input
                value={prod.focusKeyphrase ?? ""}
                maxLength={120}
                placeholder="e.g. Subaru rally style racing jacket"
                onChange={(e) => patch({ focusKeyphrase: e.target.value })}
              />
            </label>
            <small>
              Use the specific phrase a shopper would type to find this product.
            </small>
            <div className="formgrid">
              <div>
                <label>
                  SEO title
                  <input
                    value={prod.seo}
                    maxLength={250}
                    onChange={(e) => patch({ seo: e.target.value })}
                  />
                </label>
                <small>
                  {pageTitle.length} characters including the store name
                </small>
                <label>
                  Meta description
                  <textarea
                    rows={3}
                    value={prod.meta}
                    maxLength={250}
                    onChange={(e) => patch({ meta: e.target.value })}
                  />
                </label>
                <small>{prod.meta.trim().length} characters</small>
              </div>
              <div className="searchExample">
                <h4>Search preview</h4>
                <span>
                  {c.settings.domain.replace(/\/$/, "")}/products/{prod.slug}
                </span>
                <strong>{pageTitle}</strong>
                <p>{prod.meta}</p>
              </div>
            </div>
            <label>
              Product tags
              <input
                value={tagText}
                aria-describedby="tagHelp"
                placeholder="e.g. rally jackets, Subaru, contrast sleeves"
                onChange={(e) => updateTags(e.target.value)}
                onBlur={() => editTags((prod.tags ?? []).join(", "))}
              />
            </label>
            <small id="tagHelp">
              Separate tags with commas. Use up to 24 distinct tags of 64
              characters each.
            </small>
            {!!prod.tags?.length && (
              <div className="chips">
                {prod.tags.map((tag, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={"Remove tag " + tag}
                    onClick={() =>
                      updateTags(
                        prod.tags!.filter((_, j) => j !== i).join(", "),
                      )
                    }
                  >
                    {tag} <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            )}
          </section>
          <h3>Collections</h3>
          <div className="chips">
            {Object.keys(c.collections).map((k) => (
              <button
                key={k}
                aria-pressed={prod.collections.includes(k)}
                onClick={() =>
                  patch({
                    collections: prod.collections.includes(k)
                      ? prod.collections.filter((x) => x !== k)
                      : [...prod.collections, k],
                  })
                }
              >
                {k}
              </button>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={prod.personalizable}
              onChange={(e) => patch({ personalizable: e.target.checked })}
            />
            Embroidery enabled
          </label>
          <h3>Photography</h3>
          <p>
            Choose a color to edit each gallery view. The first photo is the
            main product image. Describe visible details and give each view its
            own title.
          </p>
          <select
            aria-label="Media color"
            value={color}
            disabled={uploading}
            onChange={(e) => select(e.target.value)}
          >
            {prod.colors.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {media.map((m, i) => {
            const detail = i > 0 && m.src === media[0].src;
            return (
              <fieldset className="photoEditor" key={color + i}>
                <legend>
                  {color} · {i === 0 ? "Main image" : "Image " + (i + 1)}
                  {detail && " · Enlarged detail"}
                </legend>
                <div className="photoFields">
                  <div>
                    <div className="photoSample">
                      <LetterPhoto id={prod.id} shot={m} detail={detail} />
                    </div>
                    {detail && (
                      <small>
                        This view enlarges the main image. Its text is edited
                        separately.
                      </small>
                    )}
                  </div>
                  <div>
                    <div className="photoHeading">
                      <label>
                        Gallery label
                        <input
                          maxLength={40}
                          value={m.view ?? ""}
                          placeholder={detail ? "Detail" : "View " + (i + 1)}
                          onChange={(e) =>
                            updateShot(i, { view: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Image title
                        <input
                          maxLength={250}
                          value={m.title ?? ""}
                          onChange={(e) =>
                            updateShot(i, { title: e.target.value })
                          }
                        />
                      </label>
                    </div>
                    <label>
                      Alt text
                      <input
                        maxLength={250}
                        value={m.alt}
                        onChange={(e) => updateShot(i, { alt: e.target.value })}
                      />
                    </label>
                    <label>
                      Image description
                      <input
                        maxLength={500}
                        value={m.description ?? ""}
                        onChange={(e) =>
                          updateShot(i, { description: e.target.value })
                        }
                      />
                    </label>
                  </div>
                </div>
                <div className="photoActions">
                  <button
                    disabled={!i}
                    onClick={() => {
                      const a = media.slice();
                      a.splice(i, 1);
                      a.splice(i - 1, 0, m);
                      replace(a);
                    }}
                  >
                    Move up
                  </button>
                  <button
                    disabled={media.length < 2}
                    onClick={() => replace(media.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                </div>
              </fieldset>
            );
          })}
          <label>
            {uploading
              ? "Uploading image…"
              : media.length >= 12
                ? "Maximum of 12 images per color"
                : "Upload image"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading || media.length >= 12}
              onChange={async (e) => {
                if (!e.target.files?.length) return;
                const f = new FormData();
                f.append("file", e.target.files[0]);
                e.target.value = "";
                setUploading(true);
                try {
                  const { src } = await api<{ src: string }>(f);
                  set((current) => {
                    if (current.id !== prod.id) return current;
                    const group = current.media[color];
                    const view = "View " + (group.length + 1);
                    const title = [current.name, color, view]
                      .join(" · ")
                      .slice(0, 250);
                    const alt = (
                      current.name +
                      " in " +
                      color +
                      ", " +
                      view.toLowerCase()
                    ).slice(0, 250);
                    return {
                      ...current,
                      media: {
                        ...current.media,
                        [color]: [
                          ...group,
                          { src, view, title, alt, description: alt },
                        ],
                      },
                    };
                  });
                } catch (e) {
                  alert((e as Error).message);
                } finally {
                  setUploading(false);
                }
              }}
            />
          </label>
        </>
      )}
      {prod.drop && prod.unverified && (
        <p role="note">
          Imported from {prod.drop.seller} · {prod.drop.refs.join(" / ")}. The
          quantities below control checkout. Set a size to zero to stop sales of
          that option. Confirm inventory, prices and authorization before
          clearing the unverified checkbox for product feeds.
        </p>
      )}
      <h3>Variants</h3>
      <div className="scroller">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              {[
                "size",
                "stock",
                "priceCents",
                "compareAtCents",
                "starts",
                "ends",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {prod.variants.map((v, i) => (
              <tr key={v.sku}>
                <th>{v.sku}</th>
                {(
                  [
                    "size",
                    "stock",
                    "priceCents",
                    "compareAtCents",
                    "starts",
                    "ends",
                  ] as const
                ).map((k) => (
                  <td key={k}>
                    <input
                      aria-label={v.sku + " " + k}
                      type={
                        k === "starts" || k === "ends"
                          ? "date"
                          : k === "size"
                            ? "text"
                            : "number"
                      }
                      value={v[k] ?? ""}
                      onChange={(e) =>
                        patch({
                          variants: prod.variants.map((a, j) =>
                            j === i
                              ? {
                                  ...v,
                                  [k]: ["size", "starts", "ends"].includes(k)
                                    ? e.target.value || null
                                    : e.target.value === ""
                                      ? null
                                      : +e.target.value,
                                }
                              : a,
                          ),
                        })
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Advanced · add colors, sizes, measurements and media</summary>
        <p>
          Keep existing SKUs stable. Chart columns are body chest, flat width,
          shoulder, length and sleeve in cm. Apply the JSON before saving.
        </p>
        <textarea
          rows={15}
          value={raw || JSON.stringify(prod, null, 2)}
          onChange={(e) => write(e.target.value)}
        />
        <button
          className="under"
          disabled={uploading}
          onClick={() => {
            try {
              const p = JSON.parse(raw);
              if (
                !p.colors?.length ||
                !p.media?.[p.colors[0]] ||
                !p.variants?.length ||
                typeof p.seo !== "string" ||
                typeof p.meta !== "string" ||
                (p.tags !== undefined &&
                  (!Array.isArray(p.tags) ||
                    p.tags.some((tag: unknown) => typeof tag !== "string")))
              )
                throw Error();
              set(p);
              editTags((p.tags ?? []).join(", "));
              select(p.colors[0]);
              write("");
            } catch {
              alert("Invalid design JSON");
            }
          }}
        >
          Apply JSON
        </button>
      </details>
      <label>
        Reason for update
        <input value={reason} onChange={(e) => why(e.target.value)} />
      </label>
      <button
        className="btn"
        disabled={!reason.trim() || uploading}
        onClick={() =>
          save("product", prod.id, prod, {
            revision: JSON.stringify(old),
            source,
            reason,
          })
        }
      >
        Save design
      </button>
      {stock && (
        <>
          <h3>Low stock · fewer than three units</h3>
          <div className="chips">
            {c.products.flatMap((x) =>
              x.variants
                .filter((v) => v.stock < 3)
                .map((v) => (
                  <button
                    key={v.sku}
                    onClick={() => {
                      choose(x);
                      window.scrollTo(0, 240);
                    }}
                  >
                    {v.sku} · {v.stock}
                  </button>
                )),
            )}
          </div>
        </>
      )}
    </>
  );
}
