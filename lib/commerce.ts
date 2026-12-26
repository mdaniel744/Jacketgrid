import { type Seller } from "./invoice";
import { orderPrefix } from "./identity";
import {
  validText,
  lettering,
  textSizes,
  type Catalog,
  type Cart,
  type Item,
  type Coupon,
  type Quote,
  type Session,
  type Shopper,
  type Address,
  type Snapshot,
  type Order,
  type Service,
  position,
  shippingWindow,
  paymentLabels,
  orderPayment,
  reviewedOrder,
} from "./model";
import {
  catalog,
  tx,
  doc,
  get,
  run,
  put,
  log,
  uid,
  orderById,
  json,
} from "./db";
import { z } from "zod";
import {
  createHmac,
  timingSafeEqual,
  randomBytes,
  createHash,
} from "node:crypto";
import { secret } from "./db";
export const customSchema = z.object({
  text: z.string().trim().refine(validText),
  font: z.enum(lettering).default("Block"),
  scale: z.enum(textSizes).default("Standard"),
  thread: z.string().max(25),
  placement: z.string().max(25),
  confirmed: z.literal(true),
});
export const itemSchema = z.object({
  sku: z.string().min(1).max(120),
  qty: z.number().int().min(1).max(50),
  custom: customSchema.optional(),
});
export const addressSchema = z.object({
  name: z.string().trim().min(2).max(90),
  street: z.string().trim().min(3).max(160),
  city: z.string().trim().min(2).max(90),
  unit: z.string().trim().max(50).optional(),
  country: z.literal("US"),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .refine((s) =>
      "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY"
        .split(" ")
        .includes(s),
    ),
});
export function combine(items: Item[]) {
  const lines: Item[] = [];
  for (const raw of items) {
    const item = raw.custom
      ? { ...raw, custom: customSchema.parse(raw.custom) }
      : raw;
    const i = lines.find(
      (i) => i.sku === item.sku && json(i.custom) === json(item.custom),
    );
    if (i) i.qty += item.qty;
    else lines.push({ ...item });
  }
  return lines;
}
export function price(
  c: Catalog,
  cart: Cart,
  express = false,
  strict = true,
  coupon?: Coupon,
): Quote {
  const s = c.settings,
    used: Record<string, number> = {};
  let subtotal = 0,
    sale = 0,
    fees = 0,
    discount = 0;
  const lines = cart.items.flatMap((item) => {
    const { sku, qty, custom } = item,
      p = c.products.find((p) => p.variants.some((v) => v.sku === sku)),
      v = p?.variants.find((v) => v.sku === sku);
    if (!p || !v) {
      if (strict)
        throw Error("This item is no longer available. Refresh your bag.");
      return [];
    }
    used[sku] = (used[sku] || 0) + qty;
    if (strict && (!Number.isInteger(qty) || qty < 1 || used[sku] > 50))
      throw Error("Choose between 1 and 50 of each size and color.");
    if (strict && used[sku] > v.stock)
      throw Error(
        p.name +
          " • " +
          v.color +
          " " +
          v.size +
          " has only " +
          v.stock +
          " available.",
      );
    const placements = position(p, c.rules);
    if (
      strict &&
      custom &&
      (!customSchema.safeParse(custom).success ||
        !placements.includes(custom.placement) ||
        !c.rules.threads.includes(custom.thread))
    )
      throw Error("Check embroidery placement, thread and spelling.");
    const price = v.priceCents,
      original = v.compareAtCents || price,
      fee = custom ? s.embroidery : 0,
      cut =
        coupon?.enabled && coupon.code === cart.code && !v.compareAtCents
          ? Math.round((price * qty * coupon.percent) / 100)
          : 0;
    subtotal += price * qty;
    sale += (original - price) * qty;
    discount += cut;
    fees += fee * qty;
    return [
      {
        ...item,
        id: p.id,
        price,
        original,
        fee,
        discount: cut,
        stock: v.stock,
        image: (
          p.media[v.color][custom?.placement === "Side panel" ? 1 : 0] ||
          p.media[v.color][0]
        ).src,
        slug: p.slug,
        name: p.name,
        color: v.color,
        size: v.size,
        placements,
      },
    ];
  });
  let free = Math.max(0, s.threshold - (subtotal - discount)),
    shipping = !lines.length ? 0 : express ? s.express : free ? s.standard : 0,
    tax = s.taxConfigured
      ? Math.round(((subtotal - discount + fees) * s.tax) / 10000)
      : 0;
  return {
    lines,
    subtotal,
    sale,
    discount,
    fees,
    shipping,
    tax,
    total: subtotal - discount + fees + shipping + tax,
    code: cart.code,
    express,
    currency: s.currency,
    taxConfigured: s.taxConfigured,
    eta: shippingWindow(
      express,
      lines.some((l) => l.custom) ? c.rules.days : 0,
    ),
    free,
    slow: lines.some((l) => l.custom),
  };
}
export function current(owner: string, c: Catalog) {
  const cart = doc<Cart>("cart", owner, { items: [], code: "" });
  cart.items = cart.items.filter((i) =>
    c.products.some((p) => p.variants.some((v) => v.sku === i.sku)),
  );
  return cart;
}
export const discount = (code: string) =>
  doc<Coupon | undefined>("coupon", code, undefined);
export function shopper(sess: Session, c: Catalog, express = false): Shopper {
  const cart = current(sess.owner, c);
  return {
    cart,
    promo: discount("GRID10")?.enabled ? discount("GRID10") : undefined,
    quote: price(c, cart, express, false, discount(cart.code)),
    wish: doc("wish", sess.owner, []),
    recent: doc("recent", sess.owner, []),
    user: sess.user,
  };
}
export function mutate(
  sess: Session,
  c: Catalog,
  action: string,
  b: Record<string, unknown>,
) {
  const id = sess.owner,
    cart = current(id, c);
  if (action === "wish" || action === "recent") {
    const ref = z.string().parse(b.id);
    if (!c.products.some((p) => p.id === ref)) throw Error("Unknown item");
    const ids = doc<string[]>(action, id, []),
      rest = ids.filter((x) => x !== ref);
    put(
      action,
      id,
      action === "wish" && ids.includes(ref)
        ? rest
        : [ref, ...rest].slice(0, action === "wish" ? 100 : 12),
    );
    return;
  }
  let reducing = false;
  if (action === "coupon") {
    const code = z.string().trim().toUpperCase().max(30).parse(b.code);
    if (code && !discount(code)?.enabled)
      throw Error("That discount code is unavailable.");
    cart.code = code;
  } else if (action === "add") {
    const item = itemSchema.parse(b.item);
    cart.items = combine([...cart.items, item]);
    log("add", id, item.sku, { qty: item.qty });
  } else if (action === "change") {
    const index = z.number().int().nonnegative().parse(b.index);
    if (!cart.items[index] || json(cart.items[index]) !== json(b.before))
      throw Error("Bag changed. Refresh and retry.");
    if (!b.item) cart.items.splice(index, 1);
    else {
      const next = itemSchema.parse(b.item),
        old = cart.items[index];
      reducing =
        old.sku === next.sku &&
        json(old.custom) === json(next.custom) &&
        next.qty < old.qty;
      cart.items[index] = next;
    }
    cart.items = combine(cart.items);
  } else throw Error("Unknown action");
  if (!reducing && (action !== "change" || b.item))
    price(c, cart, false, true, discount(cart.code));
  put("cart", id, cart);
}
export function merge(from: string, to: string, c: Catalog) {
  const a = current(from, c),
    b = current(to, c);
  const joined = combine([...b.items, ...a.items]);
  put("cart", to, { items: joined, code: b.code || a.code });
  put("cart", from, { items: [], code: "" });
  for (const k of ["wish", "recent"])
    put(k, to, [
      ...new Set([...doc<string[]>(k, from, []), ...doc<string[]>(k, to, [])]),
    ]);
}
export function stock(
  sku: string,
  delta: number,
  actor: string,
  reason: string,
) {
  if (
    !run(
      "UPDATE variants SET stock=stock+? WHERE sku=? AND stock+?>=0",
      delta,
      sku,
      delta,
    ).changes
  )
    throw Error("Stock changed. Please review your bag.");
  log("stock", actor, sku, { delta, reason });
}
export const phonePattern = /^[+]?[0-9 ().-]{7,24}$/;
export const checkoutSchema = z.strictObject({
  email: z.string().trim().pipe(z.email().max(150)),
  phone: z
    .string()
    .trim()
    .regex(phonePattern)
    .refine((s) => {
      const n = s.replace(/\D/g, "").length;
      return n >= 7 && n <= 15;
    }, "Enter a valid phone number.")
    .optional(),
  address: addressSchema,
  billing: addressSchema,
  paymentMethod: z.literal(orderPayment),
  attempt: z.string().min(12).max(100),
  total: z.number().int().positive(),
  express: z.boolean(),
  expected: z.string().max(100000),
});
export function checkout(sess: Session, data: z.infer<typeof checkoutSchema>) {
  return tx(() => {
    const submitted = checkoutSchema.parse(data);
    const { attempt, address, billing, email, phone, express, paymentMethod } =
        submitted,
      owner = sess.owner;
    if (!owner) throw Error("Refresh your bag before checking out.");
    const fingerprint = createHash("sha256")
      .update(json(submitted))
      .digest("hex");
    const old = get<{ id: string }>(
      "SELECT id FROM orders WHERE owner=? AND attempt=?",
      owner,
      attempt,
    );
    if (old) {
      if (doc("request", old.id, "") !== fingerprint)
        throw Error(
          "This order has already been placed. Check order tracking before placing another.",
        );
      return old.id;
    }
    const c = catalog(),
      cart = current(owner, c);
    const promo = discount(cart.code);
    if (cart.code && !promo?.enabled)
      throw Error(
        "Your discount has expired. Remove it and review your total.",
      );
    const quote = price(c, cart, express, true, promo);
    if (
      !quote.lines.length ||
      quote.total !== submitted.total ||
      reviewedOrder(cart, quote) !== submitted.expected
    )
      throw Error(
        "Your bag or prices changed. Refresh and review your order before continuing.",
      );
    if (c.settings.currency !== "USD")
      throw Error("Bank transfer invoices require USD.");
    const {
      brand,
      legal,
      contact,
      address: senderAddress,
      phone: senderPhone,
    } = c.settings;
    const seller: Seller = {
      brand,
      legal,
      contact,
      address: senderAddress,
      phone: senderPhone,
    };
    const id = orderPrefix + randomBytes(8).toString("hex").toUpperCase(),
      snap: Snapshot = {
        quote,
        address,
        billing,
        email,
        phone,
        paymentMethod,
        currency: quote.currency,
      };
    for (const l of quote.lines) stock(l.sku, -l.qty, owner, id);
    run(
      "INSERT INTO orders(id,owner,attempt,snapshot,status) VALUES(?,?,?,?,'Awaiting payment')",
      id,
      owner,
      attempt,
      json(snap),
    );
    run(
      "INSERT INTO invoice_mail(order_id,status,seller) VALUES(?,'pending',?)",
      id,
      json(seller),
    );
    put("request", id, fingerprint);
    put("cart", owner, { items: [], code: "" });
    log("order", owner, id, { total: quote.total, paymentMethod });
    log("history", owner, id, {
      message:
        "Order received · Awaiting payment by " +
        paymentLabels[paymentMethod].toLowerCase(),
    });
    return id;
  });
}
export function signOrder(id: string) {
  return createHmac("sha256", secret())
    .update("tracking:" + id)
    .digest("base64url");
}
export function authorized(o: Order, s: Session, key = "") {
  const h = signOrder(o.id);
  return (
    o.owner === s.owner ||
    s.user?.role === "admin" ||
    (Buffer.byteLength(key) === h.length &&
      timingSafeEqual(Buffer.from(h), Buffer.from(key)))
  );
}
export const referenceSchema = z
  .string()
  .trim()
  .min(4)
  .max(100)
  .regex(
    /^[a-zA-Z0-9][a-zA-Z0-9_./-]+$/,
    "Enter a transaction reference without spaces.",
  )
  .refine(
    (s) => !/^\d{13,19}$/.test(s.replace(/[.\/_-]/g, "")),
    "Use an external reference, never a card number.",
  );

function editableOrder(id: string) {
  const o = orderById(id);
  if (!o) throw Error("Order not found.");
  if (!o.snapshot.paymentMethod)
    throw Error("Archived test orders are read-only.");
  return o;
}
// Called inside the same write transaction as the authorized admin action.
// A settlement records a verified external event. It never initiates a payment.
function settlement(
  o: Order,
  actor: string,
  operation: "payment" | "refund",
  ref: string,
) {
  const reference = referenceSchema.parse(ref);
  if (get("SELECT 1 FROM settlements WHERE reference=?", reference))
    throw Error("That transaction reference has already been recorded.");
  run(
    "INSERT INTO settlements(order_id,operation,amount,currency,reference,actor) VALUES(?,?,?,?,?,?)",
    o.id,
    operation,
    o.snapshot.quote.total,
    o.snapshot.currency,
    reference,
    actor,
  );
}
export function confirmPayment(id: string, actor: string, reference: string) {
  const o = editableOrder(id);
  if (o.status !== "Awaiting payment" || o.restocked || o.paidAt)
    throw Error("This order is not awaiting payment.");
  settlement(o, actor, "payment", reference);
  run("UPDATE orders SET status='Processing' WHERE id=?", id);
  log("purchase", actor, id, { total: o.snapshot.quote.total });
  log("history", actor, id, { message: "Payment received · Processing" });
}
export function changeOrder(
  id: string,
  status: string,
  actor: string,
  tracking = "",
  restock = false,
  reference = "",
) {
  const o = editableOrder(id);
  const next: Record<string, string[]> = {
    "Awaiting payment": ["Cancelled"],
    Processing: ["Shipped", "Refunded"],
    Shipped: ["Delivered", "Refunded"],
    Delivered: ["Exchanged", "Refunded"],
    Exchanged: ["Refunded"],
  };
  const changed = status !== o.status;
  if (changed && !next[o.status]?.includes(status))
    throw Error("This status change is unavailable.");
  if (!o.paidAt && !["Cancelled", "Awaiting payment"].includes(status))
    throw Error("Confirm full payment before fulfillment.");
  const code = tracking.trim() || o.tracking;
  if (status === "Shipped" && !code)
    throw Error("Enter the shipment tracking number.");
  if (!o.paidAt && code) throw Error("An unpaid order cannot be shipped.");
  if (status === "Refunded" && changed) {
    settlement(o, actor, "refund", reference);
    put("refund", id, {
      id,
      total: o.snapshot.quote.total,
      created: new Date().toISOString(),
    });
  }
  const back =
    !o.restocked &&
    (status === "Cancelled" ||
      (restock && ["Refunded", "Exchanged"].includes(status)));
  if (!changed && code === o.tracking && !back) return;
  if (back)
    for (const l of o.snapshot.quote.lines)
      stock(l.sku, l.qty, actor, status + " " + id);
  if (status === "Delivered" && changed)
    put("delivery", id, new Date().toISOString(), true);
  run(
    "UPDATE orders SET status=?,tracking=?,restocked=? WHERE id=?",
    status,
    code,
    Number(back || o.restocked),
    id,
  );
  log("history", actor, id, {
    message: changed
      ? status
      : code !== o.tracking
        ? "Tracking updated"
        : "Items restocked",
  });
}
export function returnWindow(o: Order, now = new Date()) {
  if (o.status !== "Delivered") return null;
  const s = catalog().settings;
  const date =
    doc<string>("delivery", o.id, "") ||
    get<{ date: string }>(
      "SELECT strftime('%Y-%m-%dT%H:%M:%SZ',created) as date FROM ledger WHERE ref=? AND type='history' AND json_extract(data,'$.message') LIKE '%Delivered%' ORDER BY id LIMIT 1",
      o.id,
    )?.date;
  if (!date || !Number.isFinite(Date.parse(date))) return null;
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: s.zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const deadline = new Date(local.format(new Date(date)) + "T00:00:00Z");
  deadline.setUTCDate(deadline.getUTCDate() + s.returnDays);
  return {
    open:
      now.getTime() >= Date.parse(date) &&
      local.format(now) <= deadline.toISOString().slice(0, 10),
    until: deadline.toLocaleDateString(s.locale, {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    zone: s.zone,
  };
}
export function service(o: Order, type: string, note: string, line = 0) {
  if (!o.paidAt || o.status !== "Delivered")
    throw Error("Choose a delivered order.");
  const item = o.snapshot.quote.lines[line];
  if (!item) throw Error("Choose an item on this order.");
  if (type !== "Defect support" && (item.custom || !returnWindow(o)?.open))
    throw Error(
      "Standard returns require an eligible item within the return window after delivery. Contact us for help.",
    );
  const r: Service = {
    id: uid(),
    order: o.id,
    type,
    note: "Line " + (line + 1) + " · " + item.sku + " · " + note,
    status: "Open",
    owner: o.owner,
  };
  put("service", r.id, r);
  log("history", o.owner, o.id, { message: type + " requested" });
}
