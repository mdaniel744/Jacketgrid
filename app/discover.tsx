"use client";
import { useState, useEffect } from "react";
import { ArrowRight, ArrowUpRight, SlidersHorizontal, X } from "lucide-react";
import {
  timeline,
  link,
  resolve,
  categoryUrl,
  money,
  colors,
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
import { match, routes, pageSize } from "../lib/shop";
import { useShop, Grid, Title, Modal, Card, track } from "./client";
export function Home() {
  const { c } = useShop(),
    [make, selectMake] = useState(""),
    s = c.settings,
    r = routes(c),
    hero = c.products.find((p) => p.id === s.heroLink),
    words = s.hero.trim().replace(/\.$/, "").split(" "),
    jackets = r[motorPath]?.products || [],
    themes = c.themes.filter((t) => jackets.some((p) => p.theme === t.key)),
    makes = Array.from(new Set(themes.map((t) => t.make))).sort(),
    edit = s.edit.flatMap((id) => jackets.filter((p) => p.id === id)),
    selected = make
      ? jackets.filter((p) =>
          themes.some((t) => t.key === p.theme && t.make === make),
        )
      : edit.length
        ? edit
        : jackets.slice(0, 4),
    gear = r[racingAccessoriesPath]?.products || [],
    highlights = ["ALFACAP", "CAMCAP", "C1VEST", "ALFASHIRT"].flatMap((id) =>
      gear.filter((p) => p.id === "RCA-" + id),
    ),
    series = Array.from(new Set(themes.map((t) => t.series))).flatMap(
      (name) => {
        const p = jackets.find((p) =>
          themes.some((t) => t.series === name && p.theme === t.key),
        );
        if (!p) return [];
        const shots = p.media[p.colors[0]];
        return [{ name, shot: shots[1] || shots[0] }];
      },
    );
  return (
    <>
      {hero && (
        <section className="raceHero">
          <img
            fetchPriority="high"
            src={s.heroImage}
            title={hero.name}
            alt={hero.name + " at the racetrack"}
          />
          <div className="wrap">
            <div className="eyebrow">
              <i className="stripes" /> Motorsport collection
            </div>
            <h1>
              {words.length > 1 && (
                <>
                  {words.slice(0, -1).join(" ")}
                  <br />
                </>
              )}
              {words.at(-1)}
              <em>.</em>
            </h1>
            <div className="row raceActions">
              <a className="btn" href={motorPath}>
                Shop racing jackets <ArrowRight size={19} />
              </a>
              <a href={link(hero)} className="raceLink">
                Shop this jacket <ArrowUpRight size={17} />
              </a>
            </div>
          </div>
        </section>
      )}
      <div className="wrap home">
        {!hero && <h1>{s.brand}</h1>}
        {s.home.map((k) => {
          if (k === "edit" && jackets.length)
            return (
              <section className="section byMake" key={k}>
                <Title
                  name="Shop by make"
                  href={motorPath}
                  text="All jackets"
                />
                <div
                  className="makeTabs"
                  role="group"
                  aria-label="Filter jackets by make"
                >
                  {["", ...makes].map((name) => (
                    <button
                      key={name}
                      onClick={() => selectMake(name)}
                      aria-pressed={name === make}
                    >
                      {name || "Featured"}
                    </button>
                  ))}
                </div>
                <div aria-live="polite">
                  <Grid products={selected} />
                </div>
                {make && (
                  <a
                    className="under selectedMake"
                    href={motorPath + "/" + slug(make)}
                  >
                    View all {make} jackets <ArrowRight size={16} />
                  </a>
                )}
              </section>
            );
          if (k === "styles" && series.length)
            return (
              <section className="section" key={k}>
                <Title name="Racing collections" />
                <div className="raceSeries">
                  {series.map(({ name, shot }) => (
                    <a
                      key={name}
                      href={motorPath + "?series=" + encodeURIComponent(name)}
                    >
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
                  title="Turn 27 Originals · No. 27 varsity jacket"
                  loading="lazy"
                  alt="Turn 27 number 27 varsity jacket at the track"
                />
                <div>
                  <div className="eyebrow">
                    <i className="stripes" /> The original collection
                  </div>
                  <h2>Turn 27 Originals</h2>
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
          const products = r["/collections/" + k]?.products.slice(0, 4);
          return products?.length ? (
            <section className="section" key={k}>
              <Title name={c.collections[k]} href={"/collections/" + k} />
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
            <a href={resolve(t).driver}>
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
    teams = c.themes.filter(
      (t) =>
        !t.key.startsWith("RCA-") && c.products.some((p) => p.theme === t.key),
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
        {Array.from(new Set(teams.map((t) => t.make))).map((m) => (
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
              {t.model}
            </option>
          ))}
      </select>
      <a
        className="btn"
        href={
          model ||
          (make
            ? teams.some((t) => t.make === make && t.key.startsWith("RCJ-"))
              ? motorPath + "/" + slug(make)
              : resolve(teams.find((t) => t.make === make)!).vehicle
            : "/vehicles")
        }
      >
        Find gear <ArrowRight size={17} />
      </a>
    </div>
  );
}
export function CarJackets() {
  const { c } = useShop(),
    items = c.products.filter(isMotor);
  return items.length ? (
    <section className="motorEdit">
      <Title
        name="Car racing jackets"
        href={motorPath}
        text="View all designs"
      />
      <Grid products={items.slice(0, 4)} />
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
  const themes = c.themes.filter((t) =>
      products.some((p) => p.theme === t.key),
    ),
    fields: Record<string, string[]> = {
      category: products.map((p) => p.category),
      series: themes.map((t) => t.series),
      make: themes.filter(isSourceTheme).map((t) => t.make),
      team: themes.filter((t) => !isSourceTheme(t)).map((t) => t.team),
      driver: themes.map((t) => t.competitor.name),
      vehicle: themes
        .filter((t) => !t.key.startsWith("RCA-"))
        .map((t) => t.make + " " + t.model),
      color: products.flatMap((p) => p.colors),
      material: products.map((p) => p.material),
      fit: products.map((p) => p.fit || ""),
      size: products.flatMap((p) => p.variants.map((v) => v.size)),
      stock: ["in", "out"],
      custom: products.some((p) => p.personalizable) ? ["Yes"] : [],
      arrival: ["4", "7"],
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
          (k === "size" && products.every((p) => !p.fit))
        )
          return null;
        return (
          <details key={k} open={["size", "color"].includes(k) || q.has(k)}>
            <summary>{headings[k]}</summary>
            <div>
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
                  {k === "color" && <i style={{ background: colors[v] }} />}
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
      {[
        "/accessories",
        "/accessories/caps",
        racingAccessoriesPath,
        racingCapsPath,
        pitCrewPath,
        "/apparel/pit-crew-shirts",
        "/apparel/racing-vests",
      ].includes(path) && (
        <nav className="makes" aria-label="Shop racing accessories">
          {[
            [racingAccessoriesPath, "All racewear"],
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
        <nav className="makes" aria-label="Shop Turn 27 Originals">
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
      {path.startsWith(motorPath) && (
        <nav className="makes" aria-label="Jacket make">
          <a
            href={motorPath}
            aria-current={path === motorPath ? "page" : undefined}
          >
            All makes
          </a>
          {Array.from(
            new Map(
              c.themes
                .filter(
                  (t) =>
                    t.key.startsWith("RCJ-") &&
                    c.products.some((p) => p.theme === t.key),
                )
                .map((t) => [t.make, makePath(t)]),
            ),
          )
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([make, url]) => (
              <a
                key={make}
                href={url}
                aria-current={path === url ? "page" : undefined}
              >
                {make}
              </a>
            ))}
        </nav>
      )}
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
        <nav className="pages" aria-label="Pages">
          {Array.from({ length: pages }, (_, i) => {
            const params = new URLSearchParams(q);
            params.set("page", String(i + 1));
            return (
              <a
                key={i}
                href={path + "?" + params}
                aria-current={page === i + 1 ? "page" : undefined}
              >
                {i + 1}
              </a>
            );
          })}
        </nav>
      )}
      <div className="chips mt-8">
        {c.categories
          .filter(
            (x) =>
              products.some((p) => p.category === x.key) &&
              categoryUrl(x) !== path,
          )
          .map((x) => (
            <a key={x.key} href={categoryUrl(x)}>
              {x.name}
            </a>
          ))}
        <a href="/shop">Shop all</a>
      </div>
    </>
  );
}
