import {
  type Product,
  type Catalog,
  type Shot,
  guidePath,
  isMotor,
  link,
} from "./model";
import { identity } from "./identity";
import { shippingDetails, standardReturns } from "./offerPolicies";
import { confirmed, pages } from "./policies";
import { routes, pageSize, type Route } from "./shop";
export const absolute = (c: Catalog, p: string) =>
  new URL(p, c.settings.domain).href;
export const indexable = (c: Catalog) =>
  process.env.ALLOW_INDEXING === "true" &&
  c.settings.domain.startsWith("https://");

// Merchant attestations govern exports and seller claims, not public discovery.
export const merchantReady = (c: Catalog) =>
  indexable(c) &&
  confirmed(c.settings) &&
  !c.products.some((p) => p.unverified);
export function publicPaths(c: Catalog) {
  return [
    "/",
    "/motorsport",
    "/teams",
    "/vehicles",
    guidePath,
    ...Object.keys(pages).map((key) => "/" + key),
    ...Object.values(routes(c))
      .filter((r) => !r.target)
      .map((r) => r.path),
    ...c.products.filter((p) => p.status === "published").map((p) => link(p)),
  ];
}
export function businessSchema(c: Catalog) {
  if (!merchantReady(c)) return null;
  const s = c.settings;
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": absolute(c, "/#store"),
    url: absolute(c, "/"),
    name: s.brand,
    ...(s.brand === identity.brand && s.logo === identity.logo
      ? { logo: absolute(c, "/jacketgrid.svg") }
      : {}),
    legalName: s.legal,
    address: s.address,
    telephone: s.phone,
    email: s.contact,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      url: absolute(c, "/contact"),
      email: s.contact,
      telephone: s.phone,
      areaServed: "US",
    },
    hasMerchantReturnPolicy: {
      ...standardReturns(s),
      "@id": absolute(c, "/returns#policy"),
      merchantReturnLink: absolute(c, "/returns"),
      restockingFee: 0,
      customerRemorseReturnFees:
        "https://schema.org/ReturnFeesCustomerResponsibility",
      itemDefectReturnFees: "https://schema.org/FreeReturn",
      refundType: [
        "https://schema.org/FullRefund",
        "https://schema.org/ExchangeRefund",
      ],
      itemCondition: "https://schema.org/NewCondition",
    },
  };
}
export function productShots(p: Product, color?: string) {
  const all = color ? p.media[color] || [] : Object.values(p.media).flat();
  const seen = new Set<string>();
  return all.filter((shot) => {
    if (seen.has(shot.src)) return false;
    seen.add(shot.src);
    return true;
  });
}
function picture(c: Catalog, shot: Shot) {
  const url = absolute(c, shot.src);
  return {
    "@type": "ImageObject",
    contentUrl: url,
    url,
    name: shot.title || shot.alt,
    caption: shot.description || shot.alt,
  };
}
function groupName(c: Catalog, p: Product) {
  if (p.drop)
    return (
      c.categories.find((cat) => cat.key === p.category)?.name || p.drop.kind
    );
  if (isMotor(p)) return "Car racing jackets";
  return c.categories.find((cat) => cat.key === p.category)?.name;
}
export function schema(c: Catalog, p: Product) {
  const base = absolute(c, link(p));
  const hasStore = merchantReady(c);
  // The global policy is emitted on /returns only for a verified store.
  // Otherwise describe the visible return terms directly on the offer.
  const hasMerchantReturnPolicy = hasStore
    ? { "@id": absolute(c, "/returns#policy") }
    : standardReturns(c.settings);
  const common = {
    brand: /^RC[JA]-/.test(p.theme)
      ? undefined
      : { "@type": "Brand", name: c.settings.brand },
    material: p.material === "Not specified" ? undefined : p.material,
    category: groupName(c, p),
    keywords: p.tags?.length ? p.tags : undefined,
    additionalProperty: p.fit
      ? [{ "@type": "PropertyValue", name: "Fit", value: p.fit }]
      : undefined,
  };
  const variesBy = (["color", "size"] as const)
    .filter((key) => new Set(p.variants.map((v) => v[key])).size > 1)
    .map((key) => "https://schema.org/" + key);
  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    "@id": base + "#group",
    ...common,
    name: p.name,
    description: p.description,
    productGroupID: p.id,
    url: base,
    image: productShots(p).map((x) => picture(c, x)),
    variesBy,
    hasVariant: p.variants.map((v) => {
      const url =
        p.variants.length === 1
          ? base
          : absolute(c, link(p) + "?variant=" + encodeURIComponent(v.sku));
      return {
        "@type": "Product",
        "@id": url + "#product",
        name: [p.name, v.color, v.size].join(" · "),
        color: v.color,
        size: v.size,
        sku: v.sku,
        url,
        image: productShots(p, v.color).map((shot) => absolute(c, shot.src)),
        description: p.description,
        offers:
          (p.unverified && !p.offerConfirmed) || p.status !== "published"
            ? undefined
            : {
                "@type": "Offer",
                url,
                price: (v.priceCents / 100).toFixed(2),
                priceCurrency: c.settings.currency,
                availability:
                  "https://schema.org/" +
                  (v.stock > 0 ? "InStock" : "OutOfStock"),
                itemCondition: "https://schema.org/NewCondition",
                shippingDetails: shippingDetails(c.settings, v.priceCents),
                hasMerchantReturnPolicy,
                seller: hasStore
                  ? { "@id": absolute(c, "/#store") }
                  : undefined,
              },
      };
    }),
  };
}
// One-size, one-color designs are individual products, without artificial variants.
export function productData(c: Catalog, p: Product) {
  const group = schema(c, p);
  if (p.variants.length !== 1) return group;
  return {
    "@context": group["@context"],
    ...group.hasVariant[0],
    name: p.name,
    brand: group.brand,
    category: group.category,
    material: group.material,
    keywords: group.keywords,
    additionalProperty: group.additionalProperty,
    image: group.image,
  };
}
export function listingInfo(
  path: string,
  route: Route | undefined,
  q: URLSearchParams,
) {
  const page = Number(q.get("page") || "1");
  const valid =
    route &&
    q.size === 1 &&
    q.get("page") === String(page) &&
    Number.isInteger(page) &&
    page > 1 &&
    page <= Math.ceil(route.products.length / pageSize(path));
  return {
    canonical: valid ? path + "?page=" + page : path,
    page: valid ? page : 1,
    clean: !q.size || !!valid,
  };
}
export function collectionData(c: Catalog, route: Route, page: number) {
  const start = (page - 1) * pageSize(route.path);
  const products = route.products.slice(start, start + pageSize(route.path));
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: route.name,
    description: route.intro,
    url: absolute(c, route.path + (page > 1 ? "?page=" + page : "")),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: route.products.length,
      itemListElement: products.map((p, i) => ({
        "@type": "ListItem",
        position: start + i + 1,
        name: p.name,
        url: absolute(c, link(p)),
      })),
    },
  };
}
export function sitemapEntries(c: Catalog) {
  if (!indexable(c)) return [];
  const products = new Map(c.products.map((p) => [link(p), p]));
  return [...new Set(publicPaths(c))].map((path) => {
    const p = products.get(path);
    return {
      url: absolute(c, path),
      images: p
        ? productShots(p).map((shot) => absolute(c, shot.src))
        : undefined,
    };
  });
}

function xml(value: unknown) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
export function feed(c: Catalog, enabled = false, approved: string[] = []) {
  const exclusions: Record<string, string[]> = {},
    items: string[] = [],
    s = c.settings;
  for (const p of c.products)
    for (const v of p.variants) {
      const reasons: string[] = [],
        src = p.media[v.color]?.[0]?.src;
      if (!confirmed(s)) reasons.push("Business profile unverified");
      if (p.unverified) reasons.push("Catalog verification pending");
      if (p.material === "Not specified") reasons.push("Material pending");
      if (!enabled) reasons.push("Export disabled");
      if (p.status !== "published") reasons.push(p.status);
      if (!approved.includes(p.id)) reasons.push("Missing authorization");
      if (!s.domain.startsWith("https://")) reasons.push("No HTTPS storefront");
      if (!src?.startsWith("/media/") || !src.endsWith(".webp"))
        reasons.push("Requires owner-supplied image");
      if (
        ![
          p.name,
          p.description,
          p.material,
          v.color,
          v.size,
          v.sku,
          s.brand,
          v.priceCents,
        ].every(Boolean) ||
        v.sku.length > 50
      )
        reasons.push("Incomplete attributes or invalid SKU");
      if (reasons.length) {
        exclusions[v.sku] = reasons;
        continue;
      }
      const price = (n: number) => (n / 100).toFixed(2) + " " + s.currency;
      const category = c.categories.find((x) => x.key === p.category);
      const otherPhotos = productShots(p, v.color)
        .filter(
          (shot) =>
            shot.src !== src &&
            shot.src.startsWith("/media/") &&
            shot.src.endsWith(".webp"),
        )
        .slice(0, 10);
      const fields = {
        id: v.sku,
        item_group_id: p.id,
        item_group_title: p.name,
        product_type: [category?.department, groupName(c, p)]
          .filter(Boolean)
          .join(" > "),
        title: [p.name, v.color, v.size].join(" - ").slice(0, 150),
        description: p.description,
        link: absolute(c, link(p) + "?variant=" + encodeURIComponent(v.sku)),
        image_link: absolute(c, src),
        availability: v.stock ? "in_stock" : "out_of_stock",
        price: price(v.compareAtCents || v.priceCents),
        ...(v.compareAtCents ? { sale_price: price(v.priceCents) } : {}),
        condition: "new",
        color: v.color,
        size: v.size,
        material: p.material,
        ...(!/^RC[JA]-/.test(p.theme) ? { brand: s.brand } : {}),
        ...(category?.type !== "accessory" || p.category === "cap"
          ? { gender: "unisex", age_group: "adult", size_system: "US" }
          : {}),
      };
      items.push(
        "<item>" +
          Object.entries(fields)
            .map(([k, v]) => "<g:" + k + ">" + xml(v) + "</g:" + k + ">")
            .join("") +
          otherPhotos
            .map(
              (shot) =>
                "<g:additional_image_link>" +
                xml(absolute(c, shot.src)) +
                "</g:additional_image_link>",
            )
            .join("") +
          ["color", "size"]
            .map(
              (x) =>
                "<g:variant_option><g:name>" +
                x +
                "</g:name><g:value>" +
                xml(x === "color" ? v.color : v.size) +
                "</g:value></g:variant_option>",
            )
            .join("") +
          "</item>",
      );
    }
  return {
    xml:
      '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>' +
      xml(s.brand) +
      "</title><link>" +
      xml(s.domain) +
      "</link><description>Store catalog</description>" +
      items.join("") +
      "</channel></rss>",
    exclusions,
  };
}
