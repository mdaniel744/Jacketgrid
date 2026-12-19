import { session } from "../../../lib/auth";
import { catalog, orders } from "../../../lib/db";
export async function GET(req: Request) {
  if ((await session()).user?.role !== "admin")
    return new Response(null, { status: 403 });
  const key = new URL(req.url).searchParams.get("type"),
    c = catalog(true);
  const rows =
    key === "orders"
      ? [
          [
            "Reference",
            "Date UTC",
            "Email",
            "Status",
            "Total cents",
            "Currency",
            "Payment method",
            "Payment received UTC",
            "Payment reference",
            "Refunded UTC",
            "Refund reference",
            "Tracking",
          ],
          ...orders()
            .filter((o) => o.snapshot.paymentMethod)
            .map((o) => [
              o.id,
              o.created,
              o.snapshot.email,
              o.status,
              o.snapshot.quote.total,
              o.snapshot.currency,
              o.snapshot.paymentMethod,
              o.paidAt || "",
              o.paymentReference || "",
              o.refundedAt || "",
              o.refundReference || "",
              o.tracking,
            ]),
        ]
      : key === "variants"
        ? [
            ["Product", "SKU", "Color", "Size", "Stock", "Price cents"],
            ...c.products.flatMap((p) =>
              p.variants.map((v) => [
                p.id,
                v.sku,
                v.color,
                v.size,
                v.stock,
                v.priceCents,
              ]),
            ),
          ]
        : [
            ["ID", "Slug", "Name", "Status", "Category", "Material"],
            ...c.products.map((p) => [
              p.id,
              p.slug,
              p.name,
              p.status,
              p.category,
              p.material,
            ]),
          ];
  return new Response(
    rows
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^[=+@\-\t\r]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="jacketgrid.csv"',
        "Cache-Control": "no-store",
      },
    },
  );
}
