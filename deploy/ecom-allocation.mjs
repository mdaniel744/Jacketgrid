// One-time owner-confirmed opening allocation. Only the original sample
// inventory and comparison prices are eligible. Never reset dashboard edits.
import { hash, idFor, unique } from "./ecom-catalog.mjs";
import { uuid } from "./ecom-target.mjs";

export function allocationPlan(snapshot, seed) {
  const { store, manifest, products, families } = snapshot;
  const originals = unique(
    seed.products.flatMap((p) =>
      p.variants.map((v) => ({ ...v, product: p.id })),
    ),
    (v) => v.sku,
  );
  const bySku = unique(products, (p) => p.sku);
  const groups = unique(families, (f) => f.id);
  if (
    !uuid(store) ||
    originals.size !== 444 ||
    bySku.size !== 1341 ||
    groups.size !== 205 ||
    hash(JSON.stringify(products.map((p) => p.id).sort())) !== manifest ||
    families.some((f) => f.store_id !== store || f.status !== "active")
  )
    throw Error("Check the approved JacketGrid manifest.");
  const changes = new Map();
  for (const [sku, p] of bySku) {
    const v = originals.get(sku);
    if (
      p.store_id !== store ||
      p.id !== idFor(store, "sku", sku) ||
      !groups.has(p.family_id) ||
      p.status !== "active" ||
      p.currency !== "USD" ||
      !Number.isFinite(p.price) ||
      p.price <= 0 ||
      (v && p.family_id !== idFor(store, "family", v.product))
    )
      throw Error("Verify the identity of " + sku);
    if (!v) {
      if (p.stock_quantity !== 5 || p.sale_price !== null)
        throw Error("Review updated SKU " + sku);
      continue;
    }
    const oldSale =
      !!v.compareAtCents &&
      p.price === v.compareAtCents / 100 &&
      p.sale_price === v.priceCents / 100;
    if (
      !(oldSale || (p.price === v.priceCents / 100 && p.sale_price === null)) ||
      (p.stock_quantity !== 5 && p.stock_quantity !== v.stock)
    )
      throw Error("Review changed price or stock for " + sku);
    if (p.stock_quantity === 5 && !oldSale) continue;
    const before = {
      stock_quantity: "eq." + p.stock_quantity,
      sale_price: oldSale ? "eq." + p.sale_price : "is.null",
      ...(oldSale ? { price: "eq." + p.price } : {}),
    };
    const after = {
      stock_quantity: 5,
      ...(oldSale ? { price: p.sale_price, sale_price: null } : {}),
    };
    const k = JSON.stringify(before);
    if (!changes.has(k)) changes.set(k, { before, after, ids: [] });
    changes.get(k).ids.push(p.id);
  }
  for (const sku of originals.keys())
    if (!bySku.has(sku)) throw Error("Missing original SKU");
  return [...changes.values()];
}

export async function applyAllocation(api, store, changes) {
  for (const { before, after, ids } of changes)
    for (let i = 0; i < ids.length; i += 50) {
      const batch = ids.slice(i, i + 50);
      const result = await api.rest(
        "products",
        {
          store_id: "eq." + store,
          id: "in.(" + batch.join(",") + ")",
          currency: "eq.USD",
          status: "eq.active",
          select: "id,store_id,stock_quantity,price,sale_price",
          ...before,
        },
        "PATCH",
        after,
      );
      if (
        result.length !== batch.length ||
        result.some(
          (p) =>
            !batch.includes(p.id) ||
            p.store_id !== store ||
            p.stock_quantity !== 5 ||
            p.sale_price !== null ||
            (after.price && p.price !== after.price),
        )
      )
        throw Error("A concurrent edit requires review.");
    }
}
