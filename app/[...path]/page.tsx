import { legacyOriginalsPath } from "../../lib/identity";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { catalog, all, list, orders, doc, orderById, get } from "../../lib/db";
import { session } from "../../lib/auth";
import { BuyingGuide } from "../merchandise";
import { Information } from "../information";
import { isInfo, aliases, pages, descriptions } from "../../lib/policies";
import { authorized, signOrder, returnWindow } from "../../lib/commerce";
import {
  productData,
  collectionData,
  listingInfo,
  indexable,
  merchantReady,
  absolute,
  businessSchema,
  publicPaths,
} from "../../lib/seo";
import {
  type Address,
  guidePath,
  optionsFor,
  makePath,
  type Review,
  type Order,
  type CustomerOrder,
  categoryUrl,
  isMotor,
  isRacingAccessory,
  motorPath,
  originalsPath,
  pitCrewPath,
  racingCapsPath,
  link,
  slug,
} from "../../lib/model";
import { routes, match, pageSize, shopPath } from "../../lib/shop";
import { Bag, Saved } from "../client";
import { CarJackets, Teams, Vehicles, Listing } from "../discover";
import { ProductPage } from "../product";
import { Checkout, Account, Login, Tracking, Confirmation } from "../checkout";
import { Admin } from "../admin";
function customerView(o: Order): CustomerOrder {
  return {
    id: o.id,
    invoiceStatus: o.invoiceStatus,
    status: o.status,
    created: o.created,
    tracking: o.tracking,
    snapshot: o.snapshot,
    paidAt: o.paidAt,
    refundedAt: o.refundedAt,
  };
}
type Props = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const labels: Record<string, string> = {
  admin: "Admin sign-in",
  account: "My account",
  track: "Track your order",
  cart: "Shopping bag",
  wishlist: "Wishlist",
  "recently-viewed": "Recently viewed",
  teams: "Teams & drivers",
  motorsport: "Shop by motorsport",
  vehicles: "Cars & bikes",
  checkout: "Checkout",
  order: "Order confirmation",
  search: "Search",
  ...pages,
};
async function context({ params, searchParams }: Props) {
  const parts = (await params).path,
    path = "/" + parts.join("/"),
    key = parts[0],
    q = new URLSearchParams(),
    c = catalog(),
    r = routes(c);
  for (const [k, x] of Object.entries(await searchParams))
    for (const v of Array.isArray(x) ? x : x ? [x] : []) q.append(k, v);
  const p =
    key === "products" && parts.length === 2
      ? c.products.find((x) => x.slug === parts[1])
      : undefined;
  // Only actual list pages exist. A filtered result may have fewer pages
  // than the category, and must not fall back to the last available one.
  const listing = r[path];
  if ((listing || path === "/search") && q.has("page")) {
    const page = Number(q.get("page"));
    if (
      q.getAll("page").length !== 1 ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      String(page) !== q.get("page")
    )
      notFound();
    if (page > 1) {
      const source = listing?.products || c.products;
      const total =
        q.size === 1 ? source.length : match(source, c, q).rows.length;
      if ((page - 1) * pageSize(path) >= total) notFound();
    }
  }
  const label =
    (path === guidePath ? "How to choose a racing jacket" : undefined) ||
    p?.name ||
    r[path]?.name ||
    (Object.hasOwn(labels, key) ? labels[key] : undefined);
  return { c, key, path, parts, q, p, r, label };
}
export async function generateMetadata(props: Props) {
  const { c, path, p, label, q, r, key } = await context(props);
  const route = r[path],
    info = listingInfo(path, route, q);
  const suffix = info.page > 1 ? " · Page " + info.page : "";
  const title =
    (p?.seo ||
      (path === originalsPath ? "Originals Collection" : label) ||
      "Unavailable") +
    suffix +
    " | " +
    c.settings.brand;
  const directoryCopy: Record<string, string> = {
    motorsport:
      "Compare car racing jackets by make and series, from American classics to single-seaters. Shop matching caps, vests and crew shirts.",
    vehicles:
      "Find racing jackets and trackside clothing by car or motorcycle. Compare car designs and the vehicles behind our six fictional racing teams.",
    teams:
      "Shop all six Originals teams by name or driver number. Follow each team’s colors across racing jackets, shirts and accessories.",
  };
  const description =
    p?.meta ||
    (Object.hasOwn(directoryCopy, key) && path === "/" + key
      ? directoryCopy[key]
      : undefined) ||
    (path === guidePath
      ? "Compare body and jacket measurements, make room for a hoodie, preview custom embroidery and choose racing caps or pit crew layers to match."
      : undefined) ||
    (route
      ? route.intro + suffix
      : isInfo(key)
        ? descriptions[key]
        : undefined);
  const url = absolute(c, p ? link(p) : info.canonical);
  const publicPage = indexable(c) && publicPaths(c).includes(path);
  const index = publicPage && (!!p || info.clean);
  const preview = p
    ? p.media[optionsFor(p, q).color][0]
    : route?.products[0]?.media[route.products[0].colors[0]][0];
  const photo = {
    url: absolute(c, preview?.src || c.settings.heroImage),
    alt: preview?.alt || c.settings.hero,
  };
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: {
      index,
      follow: publicPage,
      ...(index
        ? {
            googleBot: {
              index: true,
              follow: true,
              "max-image-preview": "large" as const,
            },
          }
        : {}),
    },
    openGraph: {
      title,
      url,
      description,
      siteName: c.settings.brand,
      locale: "en_US",
      type: "website",
      images: [photo],
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images: [photo],
    },
  };
}
function Data({ value }: { value: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(value).replace(/</g, "\\u003c"),
      }}
    />
  );
}
export default async function Page(props: Props) {
  const { c, key, path, parts, q, p, r, label } = await context(props),
    s = await session();
  if (
    r[path]?.target ||
    ((r[path] || path === "/search") && q.get("page") === "1")
  ) {
    const target = shopPath(c, path);
    if (q.get("page") === "1") q.delete("page");
    permanentRedirect(target + (q.size ? "?" + q : ""));
  }
  if (path === "/collections/sale" && !r[path]) redirect("/shop");
  if (path === legacyOriginalsPath)
    permanentRedirect(originalsPath + (q.size ? "?" + q : ""));
  if (parts.length === 1 && Object.hasOwn(aliases, key))
    permanentRedirect("/" + aliases[key] + (q.size ? "?" + q : ""));
  if (key === "products" && !p && parts.length === 2) {
    // Dashboard links identify individual SKUs. Keep one canonical design URL.
    for (const design of c.products) {
      const v = design.variants.find((v) => v.ecomSlug === parts[1]);
      if (v) {
        q.set("variant", v.sku);
        q.set("color", slug(v.color));
        q.set("size", v.size);
        permanentRedirect(link(design) + "?" + q);
      }
    }
    const id = doc("redirect", parts[1], ""),
      newProd = c.products.find((x) => x.id === id);
    if (newProd) permanentRedirect(link(newProd) + (q.size ? "?" + q : ""));
  }
  if (
    !label ||
    (parts.length > 1 &&
      path !== guidePath &&
      !r[path] &&
      !p &&
      !(key === "order" && parts.length === 2))
  )
    notFound();
  const cat = p && c.categories.find((x) => x.key === p.category);
  const crumbs = [["Home", "/"]];
  function crumb(href: string) {
    const canonical = shopPath(c, href);
    if (r[canonical]) crumbs.push([r[canonical].name, canonical]);
  }
  if (p && isMotor(p)) {
    crumbs.push(["Motorsport", "/motorsport"]);
    crumb(motorPath);
    const theme = c.themes.find((t) => t.key === p.theme);
    if (theme) crumb(makePath(theme));
  } else if (p && isRacingAccessory(p)) {
    crumb(p.category === "cap" ? "/accessories" : "/apparel");
    crumb(
      p.drop
        ? "/collections/team-shirts"
        : p.category === "cap"
          ? racingCapsPath
          : pitCrewPath,
    );
  } else if (cat) {
    if (p?.id.startsWith("T27-")) crumb(originalsPath);
    crumb(categoryUrl(cat));
  } else if (path === guidePath) {
    crumb(motorPath);
  } else if (path.startsWith(motorPath + "/")) {
    crumb(motorPath);
  } else if (path === racingCapsPath) {
    crumb("/accessories");
  } else if (path === pitCrewPath) {
    crumb("/apparel");
  } else if (r[path] && path !== "/shop") {
    crumb("/shop");
  }
  crumbs.push([label, path]);
  const address = s.user
    ? doc<Address | undefined>("address", s.owner, undefined)
    : undefined;
  let body: React.ReactNode;
  if (p)
    body = (
      <>
        <Data value={productData(c, p)} />
        <ProductPage
          product={p}
          query={q.toString()}
          reviews={list<Review>("review")
            .filter(
              (v) =>
                v.approved &&
                v.product === p.id &&
                get(
                  "SELECT 1 FROM settlements WHERE order_id=? AND operation='payment'",
                  v.order,
                ),
            )
            .map((v) => v.body)}
        />
      </>
    );
  else if (r[path] || key === "search") {
    const info = listingInfo(path, r[path], q);
    body = (
      <>
        {r[path] && info.clean && (
          <Data value={collectionData(c, r[path], info.page)} />
        )}
        <Listing path={path} query={q.toString()} />
      </>
    );
  } else if (key === "admin" && s.user?.role === "admin")
    body = (
      <Admin
        data={{
          catalog: catalog(true),
          sources: Object.fromEntries(
            all<{ id: string; source: string }>(
              "select id,source from products",
            ).map((x) => [x.id, x.source]),
          ),
          orders: orders(),
          service: list("service"),
          inquiry: list("inquiry"),
          review: list("review"),
          coupons: list("coupon"),
          audit: all(
            "select type,ref,data,created from ledger where type in ('stock','history','admin','upload') order by id desc limit 250",
          ),
        }}
      />
    );
  else {
    let content: React.ReactNode;
    if (key === "admin") content = <Login admin />;
    else if (key === "cart") content = <Bag />;
    else if (key === "wishlist" || key === "recently-viewed")
      content = <Saved recent={key === "recently-viewed"} />;
    else if (key === "checkout") content = <Checkout a={address} />;
    else if (key === "account")
      content = s.user ? (
        <Account
          a={address}
          orders={orders(s.owner)
            .filter((o) => o.snapshot.paymentMethod)
            .map(customerView)}
        />
      ) : (
        <Login />
      );
    else if (key === "track")
      content = (
        <Tracking
          recent={
            s.owner
              ? orders(s.owner)
                  .filter((o) => o.snapshot.paymentMethod)
                  .slice(0, 10)
                  .map((o) => ({
                    id: o.id,
                    status: o.status,
                    created: o.created,
                  }))
              : []
          }
        />
      );
    else if (key === "order") {
      const o = orderById(parts[1]);
      if (!o || !authorized(o, s, q.get("key") || "")) notFound();
      const events = all<{ data: string; created: string }>(
        "select data,created from ledger where type='history' and ref=? order by id",
        o.id,
      ).map((x) => x.created + " · " + JSON.parse(x.data).message);
      content = (
        <Confirmation
          o={customerView(o)}
          eligibility={returnWindow(o)}
          token={signOrder(o.id)}
          events={events}
        />
      );
    } else if (path === guidePath) content = <BuyingGuide c={c} />;
    else if (key === "vehicles")
      content = (
        <>
          <Vehicles />
          <div className="chips">
            {Object.values(r)
              .filter((route) => route.path.startsWith("/vehicles/"))
              .map((route) => (
                <a
                  key={route.path}
                  id={slug(route.name)}
                  href={shopPath(c, route.path)}
                >
                  {route.name}
                </a>
              ))}
          </div>
        </>
      );
    else if (key === "teams" || key === "motorsport")
      content = (
        <>
          <div className="chips">
            {Object.values(r)
              .filter(
                (x) =>
                  !x.target &&
                  x.path.startsWith("/motorsport/") &&
                  !x.path.startsWith(motorPath + "/"),
              )
              .map((x) => (
                <a key={x.path} href={x.path}>
                  {x.name}
                </a>
              ))}
            <a href="/vehicles">Cars & bikes</a>
          </div>
          {key === "motorsport" && (
            <>
              <CarJackets />
              <h2 className="mt-12 mb-4">Teams &amp; drivers</h2>
            </>
          )}
          <Teams />
        </>
      );
    else if (isInfo(key)) {
      const store = key === "returns" ? businessSchema(c) : null;
      content = (
        <>
          {store && <Data value={store} />}
          <Information page={key} c={c} />
        </>
      );
    } else notFound();
    body = (
      <>
        {!isInfo(key) && <h1 className="pageTitle">{label}</h1>}
        {content}
      </>
    );
  }
  return (
    <div className={"wrap inside page-" + key}>
      <nav className="crumbs" aria-label="Breadcrumb">
        {crumbs.map(([n, url], i) =>
          i === crumbs.length - 1 ? (
            <span key={url}>{n}</span>
          ) : (
            <a key={url} href={url}>
              {n}
            </a>
          ),
        )}
      </nav>
      <Data
        value={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map(([name, url], i) => ({
            "@type": "ListItem",
            position: i + 1,
            name,
            item: absolute(c, url),
          })),
        }}
      />
      {(key === "contact" || key === "about") && merchantReady(c) && (
        <Data
          value={{
            "@context": "https://schema.org",
            "@type": key === "contact" ? "ContactPage" : "AboutPage",
            name: label,
            url: absolute(c, path),
            about: { "@id": absolute(c, "/#store") },
          }}
        />
      )}
      {body}
    </div>
  );
}
