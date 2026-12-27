import type { Catalog } from "./model";

// Only the product page needs a full gallery, long descriptions and size charts.
// The shared frame renders product cards, campaign photos, the search index and
// bag previews. Do not mutate the snapshot used for checkout or JSON-LD.
export function browseCatalog(c: Catalog): Catalog {
  return {
    ...c,
    products: c.products.map((p) => ({
      ...p,
      seo: "",
      meta: "",
      description: "",
      intro: "",
      care: "",
      pockets: "",
      chart: [],
      variants: p.variants.map(
        ({ sku, color, size, stock, priceCents, compareAtCents }) => ({
          sku,
          color,
          size,
          stock,
          priceCents,
          compareAtCents,
        }),
      ),
      media: Object.fromEntries(
        Object.entries(p.media).map(([color, shots]) => [
          color,
          shots
            .filter((s, index) => index < 2 || s.view === "On body")
            .map(({ src, alt, title, view }) => ({ src, alt, title, view })),
        ]),
      ),
      drop: p.drop && {
        ...p.drop,
        refs: [],
        measurements: p.drop.measurements.filter((m) => m.size === "M"),
      },
    })),
  };
}
