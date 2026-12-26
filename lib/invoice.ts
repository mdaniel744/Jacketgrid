import type { Address, Order, Settings } from "./model";
import { embroiderySummary } from "./model";

export type Seller = Pick<
  Settings,
  "brand" | "legal" | "address" | "contact" | "phone"
>;
export type Bank = { beneficiary: string; instructions: string };
export const invoiceNumber = (id: string) => "INV-" + id;
const clean = (s: string) =>
  s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " ").trim();
function formatAddress(a: Address) {
  return [a.name, a.street, a.unit, a.city, a.state, a.zip, a.country]
    .filter(Boolean)
    .map((v) => clean(v!))
    .join(", ");
}
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export function renderInvoice(o: Order, seller: Seller, bank: Bank) {
  const { quote: q, address, billing, paymentMethod, currency } = o.snapshot;
  if (
    o.status !== "Awaiting payment" ||
    o.paidAt ||
    paymentMethod !== "bank_transfer" ||
    currency !== "USD" ||
    q.currency !== currency
  )
    throw Error("No payable USD bank invoice.");
  const amount = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
      n / 100,
    );
  if (!bank.beneficiary.trim() || !bank.instructions.trim())
    throw Error("Enter the approved beneficiary and transfer instructions.");
  const id = invoiceNumber(o.id);
  const subject = "JacketGrid invoice " + id + " for your order";
  const lines = q.lines.map((l) => {
    const total = (l.price + l.fee) * l.qty - l.discount;
    return {
      name: clean([l.name, l.sku, l.color, l.size].join(" / ")),
      detail: clean(
        [
          l.qty + " x " + amount(l.price),
          l.custom &&
            "Embroidery " +
              embroiderySummary(l.custom) +
              " +" +
              amount(l.fee) +
              " each",
          l.discount && "Discount " + amount(l.discount),
        ]
          .filter(Boolean)
          .join(" | "),
      ),
      total,
    };
  });
  if (
    !lines.length ||
    q.total <= 0 ||
    lines.reduce((sum, x) => sum + x.total, 0) + q.shipping + q.tax !== q.total
  )
    throw Error("Check invoice totals.");
  const totals = [
    ["Merchandise", amount(q.subtotal)],
    ...(q.discount ? [["Discount", amount(-q.discount)]] : []),
    ...(q.fees ? [["Embroidery", amount(q.fees)]] : []),
    [q.express ? "Express shipping" : "Standard shipping", amount(q.shipping)],
    ["Tax", amount(q.tax)],
    ["Amount due in USD", amount(q.total)],
  ];
  const issuer = [
    seller.legal || seller.brand,
    seller.address,
    seller.contact,
    seller.phone,
  ]
    .map(clean)
    .join(" | ");
  const date = new Date(o.created.replace(" ", "T") + "Z").toLocaleDateString(
    "en-US",
    { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" },
  );
  const heading = [
    id + " | " + date,
    "Order " + o.id,
    issuer,
    "Bill to " + formatAddress(billing),
    "Ship to " + formatAddress(address),
  ];
  const payment = [
    "Beneficiary: " + bank.beneficiary,
    bank.instructions,
    "Transfer reference: " + o.id,
    "Please send the exact total of " +
      amount(q.total) +
      " USD once. Ignore this invoice if the order has been paid or cancelled.",
  ];
  const notes = [
    "Processing starts when we confirm your transfer. Estimated delivery is " +
      q.eta +
      ".",
    "If the bank details differ from a previous invoice, call " +
      seller.phone +
      " before paying.",
    "For assistance, contact " + seller.contact + " with your order number.",
  ];
  const text = [
    ...heading,
    "",
    ...lines.map((l) => l.name + "\n" + l.detail + " = " + amount(l.total)),
    "",
    ...totals.map(([k, v]) => k + "  " + v),
    "",
    "Bank transfer",
    ...payment,
    "",
    ...notes,
  ].join("\n");
  const paragraphs = (items: string[]) =>
    items
      .map(
        (s) =>
          "<p style='margin:6px 0'>" +
          escape(s).replaceAll("\n", "<br>") +
          "</p>",
      )
      .join("");
  const row = (a: string, b: string) =>
    "<tr><td style='padding:8px 0;border-bottom:1px solid #ddd'>" +
    a +
    "</td><td style='text-align:right;white-space:nowrap'>" +
    escape(b) +
    "</td></tr>";
  const html =
    "<div style='overflow-wrap:anywhere;max-width:640px;margin:auto;color:#1b2530;font:15px/1.5 Arial,sans-serif'><h1 style='border-top:5px solid #bb3724;padding-top:12px'>JacketGrid &middot; Invoice</h1>" +
    paragraphs(heading) +
    "<table style='width:100%;font-size:14px'>" +
    lines
      .map((l) =>
        row(
          "<b>" + escape(l.name) + "</b><br>" + escape(l.detail),
          amount(l.total),
        ),
      )
      .join("") +
    totals.map(([k, v]) => row("<b>" + escape(k) + "</b>", v)).join("") +
    "</table><div style='background:#f4f5f6;padding:16px;margin:18px 0'><h2 style='margin:0;font-size:18px'>Bank transfer</h2>" +
    paragraphs(payment) +
    "</div>" +
    paragraphs(notes) +
    "</div>";
  return { subject, text, html };
}
