"use client";
import { useState, useEffect } from "react";
import { ArrivalRail } from "./arrivalRail";
import { CampaignHero, JacketPromos, OfferBanner } from "./campaigns";
import { ArrowRight, ArrowUpRight, SlidersHorizontal, X } from "lucide-react";
import {
  type Product,
  timeline,
  link,
  resolve,
  categoryUrl,
  money,
  swatch,
  slug,
} from "../lib/model";
import { LetterPhoto, stitchView } from "./stitch";
import {
  isMotor,
  guidePath,
  motorPath,
  originalsPath,
  pitCrewPath,
  racingAccessoriesPath,
  racingCapsPath,
  isSourceTheme,
  makePath,
  position,
  validText,
} from "../lib/model";
import { match, routes, pageSize, shopPath, originalsEdits } from "../lib/shop";
import { collectionGuide } from "../lib/collectionEditorial";
import { useShop, Grid, Title, Modal, Card, track } from "./client";

const arrivalsPath = "/collections/racing-arrivals";
const shirtsPath = "/collections/team-shirts";
const leatherLooksPath = "/collections/leather-look";
const quickMakes = [
  "BMW",
  "Ferrari",
  "McLaren",
  "Mercedes-Benz",
  "Red Bull",
  "Porsche",
  "Subaru",
  "Ford",
];
const jacketLinks = [
  ["/motorsport/formula-1", "Formula 1"],
  ["/motorsport/nascar", "NASCAR"],
  ["/motorsport/rally", "Rally"],
  ["/motorsport/motorcycle", "Motorcycle"],
  [leatherLooksPath, "Leather look"],
  ["/motorsport/auto-racing", "Auto racing"],
  ["/motorsport/racing-fashion", "Racing fashion"],
];
function RacingLinks({ path }: { path?: string }) {
  const { c } = useShop(),
    r = routes(c);
  const links = [
    ...(path ? [[arrivalsPath, "New arrivals"]] : []),
    [shirtsPath, "Team polos & tees"],
    ...jacketLinks,
  ].filter(([url]) => r[url]);
  return links.length ? (
    <nav
      aria-label="Racing collections"
      className="raceShortcuts raceDestinations"
    >
      {links.map(([url, label]) => (
        <a
          key={url}
          href={url}
          aria-current={url === path ? "page" : undefined}
        >
          {label}
        </a>
      ))}
    </nav>
  ) : null;
}

function jacketEdit(products: Product[], priority: string[], limit = 4) {
  const jackets = products.filter(isMotor);
  const picks = priority.flatMap((id) => jackets.filter((p) => p.id === id));
  return [...new Set([...picks, ...jackets])].slice(0, limit);
}

export function Home() {
  const { c } = useShop(),
    [make, selectMake] = useState(""),
    s = c.settings,
    r = routes(c),
    jackets = r[motorPath]?.products || [],
    arrivals = jacketEdit(
      r[arrivalsPath]?.products || [],
      ["RCJ-D-S002", "RCJ-D-V004", "RCJ-D-S014", "RCJ-D-V023"],
      12,
    ),
    themes = new Map(c.themes.map((t) => [t.key, t])),
    makes = Array.from(
      new Set(jackets.map((p) => themes.get(p.theme)!.make)),
    ).sort(),
    shortcuts =
      makes.length > quickMakes.length
        ? quickMakes.filter((name) => makes.includes(name))
        : makes,
    edit = s.edit.flatMap((id) => jackets.filter((p) => p.id === id)),
    selected = make
      ? jackets.filter((p) => themes.get(p.theme)?.make === make).slice(0, 4)
      : edit.length
        ? edit
        : jackets.slice(0, 4),
    gear = r[racingAccessoriesPath]?.products || [],
    highlights = ["ALFACAP", "CAMCAP", "C1VEST", "ALFASHIRT"].flatMap((id) =>
      gear.filter((p) => p.id === "RCA-" + id),
    ),
    bySeries = new Map<string, Product>();
  for (const p of jackets) {
    const name = themes.get(p.theme)!.series;
    if (!bySeries.has(name)) bySeries.set(name, p);
  }
  const series = Array.from(bySeries, ([name, p]) => {
    const shots = p.media[p.colors[0]];
    return {
      name,
      shot: shots[1] || shots[0],
      url: resolve(themes.get(p.theme)!).series,
    };
  }).slice(0, 8);
  return (
    <>
      <CampaignHero />
      <OfferBanner />
      <div className="wrap home">
        {arrivals.length > 0 && (
          <section className="section raceArrivals">
            <Title name="New arrivals" href={arrivalsPath} />
            <RacingLinks />
            <ArrivalRail products={arrivals} />
          </section>
        )}
        <JacketPromos jackets={jackets} />
        {s.home.map((k) => {
          if (
            arrivals.length &&
            (k === "racing-arrivals" || k === "new-arrivals")
          )
            return null;
          if (k === "edit" && jackets.length)
            return (
              <section className="section byMake" key={k}>
                <Title
                  name="Shop by make"
                  href={motorPath}
                  text="All jackets"
                />
                <div className="makePicker">
                  <div
                    className="makeTabs"
                    role="group"
                    aria-label="Filter jackets by make"
                  >
                    {["", ...shortcuts].map((name) => (
                      <button
                        key={name}
                        onClick={() => selectMake(name)}
                        aria-pressed={name === make}
                      >
                        {name || "Featured"}
                      </button>
                    ))}
                  </div>
                  {makes.length > shortcuts.length && (
                    <select
                      aria-label="Browse all makes"
                      value={make}
                      onChange={(e) => selectMake(e.target.value)}
                    >
                      <option value="">All makes</option>
                      {makes.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div aria-live="polite">
                  <Grid products={selected} />
                </div>
                {make && (
                  <a
                    className="under selectedMake"
                    href={shopPath(c, motorPath + "/" + slug(make))}
                  >
                    View all {make} jackets <ArrowRight size={16} />
                  </a>
                )}
              </section>
            );
          if (k === "styles" && series.length)
            return (
              <section className="section" key={k}>
                <Title name="Racing collections" href="/motorsport" />
                <div className="raceSeries">
                  {series.map(({ name, shot, url }) => (
                    <a key={name} href={url}>
                      <img
                        src={shot.src}
                        title={shot.title}
                        alt=""
                        loading="lazy"
                      />
                      <span>
                        {name}
                        <ArrowUpRight size={19} />
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            );
          if (k === "racewear" && gear.length)
            return (
              <section key={k} className="section racewear">
                <Title
                  name="Caps & pit crew"
                  href={racingAccessoriesPath}
                  text="View all"
                />
                <div className="raceShortcuts">
                  {r[shirtsPath] && (
                    <a href={shirtsPath}>
                      Team polos & tees <ArrowUpRight size={16} />
                    </a>
                  )}
                  <a href={racingCapsPath}>
                    Racing caps <ArrowUpRight size={16} />
                  </a>
                  <a href={pitCrewPath}>
                    Vests & crew shirts <ArrowUpRight size={16} />
                  </a>
                </div>
                <Grid
                  products={highlights.length ? highlights : gear.slice(0, 4)}
                />
              </section>
            );
          if (k === "originals" && r[originalsPath])
            return (
              <section className="section originalBanner" key={k}>
                <img
                  src="/hero.webp"
                  title={
                    c.settings.brand + " Originals · No. 27 varsity jacket"
                  }
                  loading="lazy"
                  alt="Black and cream No. 27 varsity jacket at the racetrack"
                />
                <div>
                  <div className="eyebrow">
                    <i className="stripes" /> Varsity, bombers & more
                  </div>
                  <h2>{c.settings.brand} Originals</h2>
                  <p>Six teams. Numbered jackets, apparel and accessories.</p>
                  <a className="btn" href={originalsPath}>
                    Shop originals <ArrowRight size={17} />
                  </a>
                </div>
              </section>
            );
          if (k === "teams")
            return (
              <section className="section" key={k}>
                <Title name="Teams & drivers" href="/teams" />
                <Teams />
              </section>
            );
          if (k === "vehicles")
            return (
              <section className="section" key={k}>
                <Vehicles />
              </section>
            );
          if (k === "personalize" && r["/personalize"])
            return (
              <section className="section" key={k}>
                <Personal />
              </section>
            );
          const path = shopPath(c, "/collections/" + k);
          const products = r[path]?.products.slice(0, 4);
          return products?.length ? (
            <section className="section" key={k}>
              <Title name={r[path].name} href={path} />
              <Grid products={products} />
            </section>
          ) : null;
        })}
      </div>
    </>
  );
}

export function Teams() {
  const { c } = useShop(),
    [q, set] = useState("");
  const teams = c.themes.filter(
    (x) =>
      !isSourceTheme(x) &&
      c.products.some((p) => p.theme === x.key) &&
      [x.team, x.competitor.name, x.competitor.alias, x.competitor.number]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().replace("#", "")),
  );
  return (
    <>
      <input
        type="search"
        aria-label="Find a team, driver or number"
        placeholder="Search team, name or number"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      <div className="teams">
        {teams.map((t, i) => (
          <div
            key={t.key}
            style={
              {
                "--team": [
                  "#c32419",
                  "#263650",
                  "#a34322",
                  "#41513b",
                  "#096664",
                  "#512d54",
                ][i],
              } as React.CSSProperties
            }
          >
            <a href={resolve(t).team}>
              <b>{t.competitor.number}</b>
              {t.team}
            </a>
            <a href={shopPath(c, resolve(t).driver)}>
              {t.competitor.name} <ArrowUpRight size={14} />
            </a>
          </div>
        ))}
      </div>
      {!teams.length && <p>No teams match that search.</p>}
    </>
  );
}
export function Vehicles() {
  const { c } = useShop(),
    [make, set] = useState(""),
    [model, pick] = useState(""),
    active = new Set(c.products.map((p) => p.theme)),
    teams = Array.from(
      new Map(
        c.themes
          .filter((t) => !t.key.startsWith("RCA-") && active.has(t.key))
          .map((t) => [resolve(t).vehicle, t]),
      ).values(),
    );
  return (
    <div className="finder">
      <div>
        <h2>Cars & bikes</h2>
        <a href="/vehicles" className="under">
          Explore all models
        </a>
      </div>
      <select
        aria-label="Make"
        value={make}
        onChange={(e) => {
          set(e.target.value);
          pick("");
        }}
      >
        <option value="">Choose make</option>
        {Array.from(new Set(teams.map((t) => t.make)))
          .sort()
          .map((m) => (
            <option key={m}>{m}</option>
          ))}
      </select>
      <select
        aria-label="Model"
        value={model}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">Choose model</option>
        {teams
          .filter((t) => !make || t.make === make)
          .map((t) => (
            <option value={resolve(t).vehicle} key={t.key}>
              {make ? t.model : t.make + " " + t.model}
            </option>
          ))}
      </select>
      <a
        className="btn"
        href={shopPath(
          c,
          model ||
            (make
              ? teams.some((t) => t.make === make && t.key.startsWith("RCJ-"))
                ? motorPath + "/" + slug(make)
                : resolve(teams.find((t) => t.make === make)!).vehicle
              : "/vehicles"),
        )}
      >
        Find gear <ArrowRight size={17} />
      </a>
    </div>
  );
}
export function CarJackets() {
  const { c } = useShop(),
    items = jacketEdit(c.products, [
      "RCJ-D-S002",
      "RCJ-D-S010",
      "RCJ-SUB",
      "RCJ-D-V023",
    ]);
  return items.length ? (
    <section className="motorEdit">
      <Title name="Racing jackets" href={motorPath} text="View all" />
      <Grid products={items} />
      <div className="motorLinks">
        {[arrivalsPath, shirtsPath, leatherLooksPath].map((url) => {
          const route = routes(c)[url];
          return (
            route && (
              <a key={url} href={url} className="under">
                {route.name}
              </a>
            )
          );
        })}
      </div>
    </section>
  ) : null;
}
function Personal() {
  const { c } = useShop(),
    p =
      c.products.find((p) => p.personalizable && p.id === "RCJ-CAD") ||
      c.products.find((p) => p.personalizable)!,
    [text, set] = useState("ALEX 27"),
    placement = position(p, c.rules)[0] || "Chest";
  const custom = {
    text,
    placement,
    thread: c.rules.threads[0],
    confirmed: false,
  };
  return (
    <div className="personal">
      <div className="example">
        <LetterPhoto
          id={p.id}
          shot={
            p.media[p.colors[0]][stitchView(placement)] ||
            p.media[p.colors[0]][0]
          }
          custom={validText(text) ? custom : undefined}
        />
      </div>
      <div>
        <div className="eyebrow">
          <i className="stripes" />
          Custom embroidery
        </div>
        <h2>Personalize your jacket</h2>
        <p>
          Try a name or initials. Add embroidery for{" "}
          {money(c.settings.embroidery, c.settings)} per item.
        </p>
        <input
          aria-label="Preview a name"
          placeholder="ALEX 27"
          maxLength={12}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        {text && !validText(text) && (
          <small role="alert">
            Use letters A–Z, numbers, spaces, apostrophes, hyphens or periods.
          </small>
        )}
        <a
          className="btn"
          href={link(p) + "#embroidery"}
          onClick={() => {
            try {
              sessionStorage.setItem(
                "design-" + p.id,
                validText(text) ? text : "",
              );
            } catch {}
          }}
        >
          Design this jacket <ArrowRight />
        </a>
        <a className="under allPersonal" href="/personalize">
          All personalized styles
        </a>
      </div>
    </div>
  );
}
const headings: Record<string, string> = {
  tag: "Tag",
  category: "Style",
  series: "Motorsport",
  make: "Make",
  team: "Team",
  driver: "Driver or rider",
  vehicle: "Vehicle",
  color: "Color",
  material: "Material",
  fit: "Fit",
  size: "Size",
  stock: "Availability",
  custom: "Embroidery",
  arrival: "Delivery after payment",
};
const sizeOrder = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];

function JacketMakes({ path }: { path: string }) {
  const { c } = useShop();
  const routesByMake = new Map<string, string>();
  const active = new Set(c.products.filter(isMotor).map((p) => p.theme));
  for (const t of c.themes) {
    if (active.has(t.key)) routesByMake.set(t.make, shopPath(c, makePath(t)));
  }
  const all = [...routesByMake].sort(([a], [b]) => a.localeCompare(b, "en"));
  const current = all.find(([, url]) => url === path)?.[0];
  return (
    <details className="jacketMakes">
      <summary>{current ? "Make · " + current : "Browse by make"}</summary>
      <nav className="makes" aria-label="Jacket make">
        {[["All makes", motorPath], ...all].map(([make, url]) => (
          <a
            key={url}
            href={url}
            aria-current={path === url ? "page" : undefined}
          >
            {make}
          </a>
        ))}
      </nav>
    </details>
  );
}

export function Listing({ path, query }: { path: string; query: string }) {
  const { c } = useShop(),
    [qs, set] = useState(query),
    [show, toggle] = useState(false),
    storeRoutes = routes(c),
    route = storeRoutes[path],
    products = route?.products || c.products,
    q = new URLSearchParams(qs);
  useEffect(() => {
    const restore = () => set(location.search.slice(1));
    window.addEventListener("popstate", restore);
    if (path === "/search") track("search");
    return () => window.removeEventListener("popstate", restore);
  }, [path]);
  const { rows, approx } = match(products, c, q),
    perPage = pageSize(path),
    pages = Math.max(1, Math.ceil(rows.length / perPage)),
    page = Math.max(1, Math.min(pages, parseInt(q.get("page") || "1") || 1));
  function apply(v: URLSearchParams) {
    v.delete("page");
    history.pushState(null, "", path + (v.size ? "?" + v : ""));
    set(v.toString());
    track("filter");
  }
  function change(k: string, val: string, multi = false) {
    const next = new URLSearchParams(q);
    if (multi) {
      if (next.getAll(k).includes(val)) next.delete(k, val);
      else next.append(k, val);
    } else if (val) next.set(k, val);
    else next.delete(k);
    apply(next);
  }
  const themeKeys = new Set(products.map((p) => p.theme)),
    themes = c.themes.filter((t) => themeKeys.has(t.key)),
    hasStock = products.some((p) => p.variants.some((v) => v.stock > 0)),
    hasNew = products.some((p) => p.drop),
    fields: Record<string, string[]> = {
      category: products.map((p) => p.category),
      series: themes.map((t) => t.series),
      make: themes.filter(isSourceTheme).map((t) => t.make),
      team: themes.filter((t) => !isSourceTheme(t)).map((t) => t.team),
      driver: themes
        .filter((t) => !isSourceTheme(t))
        .map((t) => t.competitor.name),
      vehicle: themes
        .filter((t) => !t.key.startsWith("RCA-"))
        .map((t) => t.make + " " + t.model),
      color: products.flatMap((p) =>
        p.colors.flatMap((v) =>
          v === "As shown"
            ? []
            : v
                .split(" & ")
                .map((shade) => (shade === "Royal Blue" ? "Blue" : shade)),
        ),
      ),
      material: products
        .map((p) => p.material)
        .filter((m) => m !== "Not specified"),
      fit: products.map((p) => p.fit || ""),
      size: products.flatMap((p) => p.variants.map((v) => v.size)),
      stock: hasStock ? ["in", "out"] : [],
      custom: products.some((p) => p.personalizable) ? ["Yes"] : [],
      arrival: hasStock ? ["4", "7"] : [],
    };
  const label = (k: string, v: string) =>
    k === "category"
      ? c.categories.find((x) => x.key === v)?.name
      : k === "stock"
        ? v === "in"
          ? "In stock"
          : "Sold out"
        : k === "arrival"
          ? (v === "4" ? "Express " : "Standard ") +
            timeline[v === "4" ? "express" : "standard"]
              .map((d) => d + timeline.handling)
              .join("-") +
            " business days"
          : v;
  const active = [...q].filter(
    ([k]) =>
      !["q", "sort", "page"].includes(k) &&
      [...Object.keys(fields), "min", "max", "tag"].includes(k),
  );
  const guide =
    page === 1 && !active.length && !q.has("q")
      ? collectionGuide(path, storeRoutes)
      : undefined;
  function reset() {
    const next = new URLSearchParams();
    if (q.get("q")) next.set("q", q.get("q")!);
    apply(next);
  }
  const controls = (
    <div className="facets">
      {Object.entries(fields).map(([k, values]) => {
        const opts = Array.from(new Set(values.filter(Boolean)));
        if (
          !opts.length ||
          (opts.length === 1 && k !== "custom") ||
          (k === "size" && products.every((p) => !p.fit && !p.drop))
        )
          return null;
        if (k === "size") {
          const rank = (value: string) => {
            const index = sizeOrder.indexOf(value);
            return index < 0 ? sizeOrder.length : index;
          };
          opts.sort((a, b) => rank(a) - rank(b));
        } else if (
          ["series", "make", "color", "vehicle", "material"].includes(k)
        )
          opts.sort((a, b) => a.localeCompare(b, "en"));
        return (
          <details key={k} open={["size", "color"].includes(k) || q.has(k)}>
            <summary>{headings[k]}</summary>
            <div className={opts.length > 12 ? "facetScroll" : undefined}>
              {opts.map((v) => (
                <label className="check" key={v}>
                  <input
                    type="checkbox"
                    checked={q.getAll(k).includes(v)}
                    onChange={() =>
                      change(
                        k,
                        q.get(k) === v && ["stock", "arrival"].includes(k)
                          ? ""
                          : v,
                        !["stock", "arrival"].includes(k),
                      )
                    }
                  />
                  {k === "color" && <i style={{ background: swatch(v) }} />}
                  {label(k, v)}
                </label>
              ))}
            </div>
          </details>
        );
      })}
      <details>
        <summary>Price ({c.settings.currency})</summary>
        <div className="pair">
          {["min", "max"].map((k) => (
            <input
              type="number"
              step="0.01"
              key={k}
              aria-label={k + " price"}
              min="0"
              value={q.get(k) || ""}
              onChange={(e) => change(k, e.target.value)}
              placeholder={k}
            />
          ))}
        </div>
      </details>
    </div>
  );
  return (
    <>
      <div className="intro">
        <h1>
          {(path === "/shop" && q.get("tag")) ||
            route?.name ||
            (q.get("q") ? "Search “" + q.get("q") + "”" : "Search all")}
        </h1>
        <p>
          {(path === "/shop" &&
            q.get("tag") &&
            "Compare matching designs or clear the tag to see the full catalog.") ||
            route?.intro ||
            "Search the full collection by number, style, model or size."}
        </p>
        {(path.startsWith(motorPath) || path === "/jackets") && (
          <a className="under" href={guidePath}>
            How to choose your racing jacket
          </a>
        )}
        {path === "/personalize" && (
          <a href="/returns" className="under">
            Embroidery & returns
          </a>
        )}
      </div>
      {(path.startsWith(motorPath) ||
        path === arrivalsPath ||
        path === leatherLooksPath ||
        path === "/jackets" ||
        (path.startsWith("/jackets/") && hasNew) ||
        jacketLinks.some(([url]) => url === path)) && (
        <RacingLinks path={path} />
      )}
      {((hasNew && path.startsWith("/apparel/")) ||
        [
          shirtsPath,
          "/motorsport/team-apparel",
          "/apparel",
          "/accessories",
          "/accessories/caps",
          racingAccessoriesPath,
          racingCapsPath,
          pitCrewPath,
          "/apparel/pit-crew-shirts",
          "/apparel/racing-vests",
        ].includes(path)) && (
        <nav className="makes" aria-label="Shop racing accessories">
          {[
            [racingAccessoriesPath, "All racewear"],
            [shirtsPath, "Team polos & tees"],
            ["/apparel/racing-polos", "Racing polos"],
            ["/apparel/team-t-shirts", "Team T-shirts"],
            [racingCapsPath, "Racing caps"],
            [pitCrewPath, "Pit crew apparel"],
            ["/apparel/racing-vests", "Vests"],
            ["/apparel/pit-crew-shirts", "Crew shirts"],
            ["/accessories", "All accessories"],
          ].map(
            ([url, name]) =>
              storeRoutes[url] && (
                <a
                  key={url}
                  href={url}
                  aria-current={path === url ? "page" : undefined}
                >
                  {name}
                </a>
              ),
          )}
        </nav>
      )}
      {path === originalsPath && (
        <nav
          className="makes"
          aria-label={"Shop " + c.settings.brand + " Originals"}
        >
          <a
            href={originalsPath}
            aria-current={!q.has("category") ? "page" : undefined}
          >
            All originals
          </a>
          {[
            ["jacket", "Jackets"],
            ["apparel", "Apparel"],
            ["accessory", "Accessories"],
          ].map(([type, name]) => {
            const cats = c.categories
              .filter(
                (x) =>
                  x.type === type && products.some((p) => p.category === x.key),
              )
              .map((x) => x.key);
            if (!cats.length) return null;
            const filter = new URLSearchParams(
              cats.map((key) => ["category", key]),
            );
            return (
              <a
                href={originalsPath + "?" + filter}
                key={type}
                aria-current={
                  cats.every((key) => q.getAll("category").includes(key))
                    ? "page"
                    : undefined
                }
              >
                {name}
              </a>
            );
          })}
          <a href="/teams">
            By team <ArrowUpRight size={14} />
          </a>
        </nav>
      )}
      {[
        originalsPath,
        "/shop",
        "/collections/gifts",
        "/collections/new-arrivals",
        ...Object.values(originalsEdits).map(([url]) => url),
      ].includes(path) && (
        <nav className="chips mb-6" aria-label="Explore collections">
          {[
            originalsPath,
            ...Object.values(originalsEdits).map(([url]) => url),
            "/collections/gifts",
            "/collections/new-arrivals",
          ].map(
            (url) =>
              url !== path &&
              storeRoutes[url] && (
                <a key={url} href={url}>
                  {storeRoutes[url].name}
                </a>
              ),
          )}
        </nav>
      )}
      {path.startsWith(motorPath) && <JacketMakes path={path} />}
      <div className="listingbar row between">
        <button onClick={() => toggle(!show)}>
          <SlidersHorizontal size={17} /> Filters
          {active.length ? " (" + active.length + ")" : ""}
        </button>
        <span aria-live="polite">
          {rows.length} {rows.length === 1 ? "design" : "designs"}
        </span>
        <select
          aria-label="Sort"
          value={q.get("sort") || ""}
          onChange={(e) => change("sort", e.target.value)}
        >
          <option value="">Featured</option>
          <option value="new">New arrivals</option>
          <option value="low">Price, low to high</option>
          <option value="high">Price, high to low</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>
      {!!active.length && (
        <div className="chips">
          {active.map(([k, v]) => (
            <button key={k + v} onClick={() => change(k, v, true)}>
              {headings[k] || k} · {label(k, v)} <X size={13} />
            </button>
          ))}
          <button className="under" onClick={reset}>
            Clear all
          </button>
        </div>
      )}
      {show && (
        <Modal
          title={
            "Filters · " +
            rows.length +
            (rows.length === 1 ? " design" : " designs")
          }
          close={() => toggle(false)}
          side="left"
        >
          <button className="under mb-4" onClick={reset}>
            Clear all
          </button>
          {controls}
          <button
            className="btn full sticky bottom-0"
            onClick={() => toggle(false)}
          >
            View {rows.length} {rows.length === 1 ? "design" : "designs"}
          </button>
        </Modal>
      )}
      {approx && <p>No exact matches. Showing similar spellings.</p>}
      {!rows.length ? (
        <div className="empty">
          <h2>No matching designs</h2>
          <p>Try another color or size, or browse all styles.</p>
          <button className="under" onClick={reset}>
            Clear filters
          </button>{" "}
          ·{" "}
          <a href="/shop" className="under">
            Shop all
          </a>
        </div>
      ) : (
        <>
          {q.has("arrival") && (
            <p>
              {label("arrival", q.get("arrival")!)} after payment confirmation.
              Allow {c.rules.days} extra business days for embroidery.
            </p>
          )}
          <div className="products">
            {rows.slice((page - 1) * perPage, page * perPage).map((x) => (
              <Card {...x} key={x.p.id + x.v.color + x.size} />
            ))}
          </div>
        </>
      )}
      {pages > 1 && (
        <nav className="pages catalogPages" aria-label="Pages">
          {Array.from({ length: pages }, (_, i) => {
            const n = i + 1;
            if (pages > 6 && n > 1 && n < pages && Math.abs(n - page) > 1) {
              return n === page - 2 || n === page + 2 ? (
                <span key={n} aria-hidden="true">
                  …
                </span>
              ) : null;
            }
            const params = new URLSearchParams(q);
            if (n === 1) params.delete("page");
            else params.set("page", String(n));
            return (
              <a
                key={n}
                href={path + (params.size ? "?" + params : "")}
                aria-label={"Page " + n}
                aria-current={page === n ? "page" : undefined}
                rel={
                  n === page - 1 ? "prev" : n === page + 1 ? "next" : undefined
                }
              >
                {n}
              </a>
            );
          })}
        </nav>
      )}
      {guide && (
        <section className="collectionGuide">
          <h2>{guide.heading}</h2>
          <p>{guide.text}</p>
          <div className="chips">
            {guide.links.map(({ href, label }) => (
              <a key={href} href={shopPath(c, href)}>
                {label}
              </a>
            ))}
          </div>
        </section>
      )}
      <div className="chips mt-8">
        {c.categories
          .filter(
            (x) =>
              products.some((p) => p.category === x.key) &&
              shopPath(c, categoryUrl(x)) !== path,
          )
          .map((x) => (
            <a key={x.key} href={shopPath(c, categoryUrl(x))}>
              {x.name}
            </a>
          ))}
        <a href="/shop">Shop all</a>
      </div>
    </>
  );
}
