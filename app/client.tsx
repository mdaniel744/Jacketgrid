"use client";
import { identity } from "../lib/identity";
import "./navigation.css";
import "./bag.css";
import { LetterPhoto, placementName, stitchView } from "./stitch";
import {
  embroiderySummary,
  isMotor,
  isRacingAccessory,
  makePath,
  originalsPath,
  guidePath,
  pitCrewPath,
  racingAccessoriesPath,
  racingCapsPath,
  lettering,
  motorPath,
  textSizes,
  validText,
} from "../lib/model";
import React, {
  useState,
  useRef,
  useContext,
  createContext,
  useEffect,
} from "react";
import {
  Search,
  Clock3,
  Mail,
  MapPin,
  Phone,
  Menu,
  Truck,
  Heart,
  ShoppingBag,
  CheckCircle2,
  UserRound,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Minus,
  Trash2,
  RotateCcw,
  Ruler,
  MoveRight,
} from "lucide-react";
import {
  type Catalog,
  type Product,
  type Shopper,
  type Item,
  type Custom,
  type Quote,
  type Variant,
  link,
  colors,
  swatch,
  categoryUrl,
  dep,
  money,
} from "../lib/model";
import { confirmed, type ContactProfile } from "../lib/policies";
import { match, routes } from "../lib/shop";
type Info = {
  contact: ContactProfile;
  c: Catalog;
  s: Shopper;
  update: (b: object) => Promise<boolean>;
  open: (name: string) => void;
  busy: boolean;
  error: string;
};
const Context = createContext<Info>(null!);
export const useShop = () => useContext(Context);
export async function api<T = Shopper>(body: object): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch("/api/store", {
    method: "POST",
    headers: {
      "x-turn": "1",
      ...(!form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error(
      "The store could not be reached. Check your connection and try again.",
    );
  const value = await res.json();
  if (!res.ok) throw Error(value.error || "Please try again.");
  return value;
}
export const track = (type: string) =>
  void api({ action: "event", type }).catch(() => {});
export function Brand() {
  const { c } = useShop();
  const { logo, brand } = c.settings;
  if (logo === identity.logo && brand === identity.brand)
    return (
      <a className="logo jacketMark" href="/" aria-label={brand}>
        <img src="/jacketgrid.svg" alt={brand} width={275} height={40} />
      </a>
    );
  const [a, ...b] = logo.split(" ");
  return (
    <a className="logo" href="/" aria-label={c.settings.brand}>
      <span>{a}</span>
      <em>{b.join(" ")}</em>
    </a>
  );
}
export function Modal({
  title,
  close,
  children,
  side = "",
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  side?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!,
      old = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      className={side}
      ref={ref}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <section>
        <div className="row between modal-title">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
type MenuLink = [string, string];
type MenuGroup = { title: string; links: MenuLink[] };
type ShopMenu = {
  label: string;
  url: string;
  groups?: MenuGroup[];
  picks?: Product[];
};

function shopNavigation(c: Catalog) {
  const r = routes(c);
  const jackets = r[motorPath]?.products || [];
  const originals = r[originalsPath]?.products || [];
  const themes = c.themes.filter((t) => jackets.some((p) => p.theme === t.key));
  const makes = Array.from(new Map(themes.map((t) => [t.make, makePath(t)])))
    .filter(([, path]) => r[path])
    .sort(([a], [b]) => a.localeCompare(b, "en"));
  const series = Array.from(new Set(themes.map((t) => t.series)))
    .sort()
    .map<MenuLink>((name) => [
      name,
      motorPath + "?series=" + encodeURIComponent(name),
    ]);
  const available = (links: MenuLink[]) => links.filter(([, path]) => r[path]);
  const categories = (department: string, onlyOriginals = false) =>
    c.categories
      .filter((x) => dep(x) === department && r[categoryUrl(x)])
      .filter(
        (x) => !onlyOriginals || originals.some((p) => p.category === x.key),
      )
      .map<MenuLink>((x) => [
        x.key === "cap" ? "All hats & caps" : x.name,
        onlyOriginals &&
        r[categoryUrl(x)].products.some(
          (p) => isMotor(p) || isRacingAccessory(p),
        )
          ? originalsPath + "?category=" + encodeURIComponent(x.key)
          : categoryUrl(x),
      ]);
  const newStyles = available([
    ["New racing arrivals", "/collections/racing-arrivals"],
    ["Leather-look jackets", "/collections/leather-look"],
  ]);
  const carGroups = [
    { title: "Shop by make", links: makes },
    { title: "Racing styles", links: [...newStyles, ...series] },
  ];
  const carPicks = [
    jackets[0],
    jackets.find((p) => p.id === "RCJ-SUB" && p !== jackets[0]) ?? jackets[1],
  ].filter(Boolean);
  const accessories = available([
    ["Racing caps", racingCapsPath],
    ["Team polos & tees", "/collections/team-shirts"],
    ["Pit crew gear", pitCrewPath],
    ["All racing gear", racingAccessoriesPath],
  ]);
  const picks = accessories.slice(0, 2).map(([, path]) => r[path].products[0]);
  const allCollections = available(
    Object.entries(c.collections).map(([key, label]) => [
      label,
      "/collections/" + key,
    ]),
  ).filter(
    ([, url]) =>
      ![
        originalsPath,
        racingCapsPath,
        pitCrewPath,
        "/collections/sale",
      ].includes(url),
  );
  const menus: Record<string, ShopMenu> = {
    shirts: {
      label: "Team shirts",
      url: "/collections/team-shirts",
      groups: [
        {
          title: "Racing apparel",
          links: available([
            ["Racing polos", "/apparel/racing-polos"],
            ["Team T-shirts", "/apparel/team-t-shirts"],
            ["Pit crew apparel", pitCrewPath],
            ["Racing caps", racingCapsPath],
          ]),
        },
        {
          title: "Explore",
          links: [
            ...newStyles,
            ...available([
              ["All apparel", "/apparel"],
              ["All racing gear", racingAccessoriesPath],
            ]),
          ],
        },
      ],
      picks: r["/collections/team-shirts"]?.products.slice(0, 2),
    },
    jackets: {
      label: "Racing jackets",
      url: r[motorPath] ? motorPath : "/jackets",
      groups: jackets.length
        ? carGroups
        : [{ title: "Shop by style", links: categories("jackets") }],
      picks: carPicks,
    },
    accessories: {
      label: "Hats & accessories",
      url: "/accessories",
      groups: [
        { title: "Racing gear", links: accessories },
        { title: "By category", links: categories("accessories") },
      ],
      picks: picks.length ? picks : r["/accessories"]?.products.slice(0, 2),
    },
    originals: {
      label: "Originals",
      url: originalsPath,
      groups: [
        { title: "Jackets", links: categories("jackets", true) },
        {
          title: "Apparel & teams",
          links: [
            ...categories("apparel", true),
            ["Teams & drivers", "/teams"],
            ["Cars & bikes", "/vehicles"],
          ],
        },
      ],
      picks: c.settings.edit
        .map((id) => originals.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .concat(originals)
        .filter((p, i, a) => a.indexOf(p) === i)
        .slice(0, 2),
    },
    personalize: { label: "Embroidery", url: "/personalize" },
    sale: { label: "Sale", url: "/collections/sale" },
    apparel: {
      label: "Apparel",
      url: "/apparel",
      groups: [
        { title: "Apparel styles", links: categories("apparel") },
        { title: "Collections", links: allCollections },
      ],
      picks: r["/apparel"]?.products.slice(0, 2),
    },
    motorsport: {
      label: "Motorsport",
      url: "/motorsport",
      groups: carGroups,
      picks: carPicks,
    },
  };
  // Existing stores keep custom navigation, while the former default gets the new layout.
  const order =
    c.settings.nav.join(",") ===
    "jackets,apparel,accessories,motorsport,personalize,sale"
      ? ["jackets", "accessories", "originals", "personalize", "sale"]
      : c.settings.nav;
  const displayOrder =
    order.join(",") === "jackets,accessories,originals,personalize,sale"
      ? ["jackets", "shirts", "accessories", "originals", "personalize", "sale"]
      : order;
  const items = Array.from(new Set(displayOrder)).filter(
    (k) => menus[k] && (k === "motorsport" || r[menus[k].url]),
  );
  return { menus, items, allCollections: [...newStyles, ...allCollections] };
}

function MenuGroups({ menu }: { menu: ShopMenu }) {
  return (
    <>
      {menu.groups?.map(({ title, links }) =>
        links.length ? (
          <div className="turnGroup" key={title}>
            <b>{title}</b>
            <div className={links.length > 7 ? "turnColumns" : ""}>
              {links.map(([label, url]) => (
                <a href={url} key={url}>
                  {label}
                </a>
              ))}
            </div>
          </div>
        ) : null,
      )}
    </>
  );
}

function Header({ panel }: { panel: string }) {
  const { c, s, open } = useShop(),
    [menu, set] = useState(""),
    [sub, select] = useState(""),
    count = s.cart.items.reduce((a, i) => a + i.qty, 0),
    nav = useRef<HTMLElement>(null),
    settings = c.settings,
    { menus, items, allCollections } = shopNavigation(c);
  const show = (n: string) => {
    set("");
    select("");
    open(n);
  };
  const rootMenu = useRef<HTMLDivElement>(null);
  const previous = useRef("");
  useEffect(() => {
    if (!rootMenu.current || previous.current === sub) return;
    const el = sub
      ? rootMenu.current.querySelector("button")
      : rootMenu.current.querySelector<HTMLButtonElement>(
          `button[data-menu="${previous.current}"]`,
        );
    el?.focus({ preventScroll: true });
    rootMenu.current.closest("dialog")?.scrollTo(0, 0);
    previous.current = sub;
  }, [sub]);
  return (
    <>
      <a className="announce" href="/shipping">
        <Truck size={16} strokeWidth={1.8} />
        {settings.banner.replace(
          "{threshold}",
          money(settings.threshold, settings),
        )}
      </a>
      <header
        className="mainhead"
        ref={nav}
        onMouseLeave={() => set("")}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            set("");
            nav.current
              ?.querySelector<HTMLButtonElement>("[aria-expanded=true]")
              ?.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) set("");
        }}
      >
        <div className="wrap row between">
          <button
            className="mobileMenu"
            aria-label="Open menu"
            onClick={() => show("menu")}
          >
            <Menu />
          </button>
          <Brand />
          <nav className="nav row turnNav" aria-label="Shop">
            {items.map((k) => {
              const active = menu === k;
              const item = menus[k];
              const expand = item.groups?.some((g) => g.links.length);
              return (
                <div
                  key={k}
                  className="turnItem"
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) set("");
                  }}
                >
                  <a
                    href={item.url}
                    className={k === "sale" ? "sale" : undefined}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse") set(expand ? k : "");
                    }}
                    onFocus={() => {
                      if (!active) set("");
                    }}
                  >
                    {item.label}
                  </a>
                  {expand && (
                    <button
                      type="button"
                      aria-label={item.label + " menu"}
                      aria-expanded={active}
                      aria-controls={active ? "nav-" + k : undefined}
                      onClick={() => set(active ? "" : k)}
                    >
                      <ChevronDown size={14} />
                    </button>
                  )}
                  {active && (
                    <div className="mega turnPanel" id={"nav-" + k}>
                      <div className="wrap">
                        <div className="turnLinks">
                          <a href={item.url} className="turnBrowse">
                            All {item.label}
                            <ArrowRight size={17} />
                          </a>
                          <div className="turnCategories">
                            <MenuGroups menu={item} />
                          </div>
                        </div>
                        {item.picks?.map((p) => (
                          <a className="turnPick" key={p.id} href={link(p)}>
                            <img
                              src={p.media[p.colors[0]][0].src}
                              title={p.media[p.colors[0]][0].title}
                              alt=""
                            />
                            {p.name}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
          <div className="tools row" onMouseEnter={() => set("")}>
            <button aria-label="Search" onClick={() => show("search")}>
              <Search />
            </button>
            <a className="accountIcon" href="/account" aria-label="Account">
              <UserRound />
            </a>
            <a
              href="/wishlist"
              aria-label={"Wishlist, " + s.wish.length + " saved"}
            >
              <Heart fill={s.wish.length ? "currentColor" : "none"} />
            </a>
            <button
              aria-label={"Shopping bag, " + count + " items"}
              onClick={() => show("bag")}
            >
              <ShoppingBag />
              <span className="counter">{count}</span>
            </button>
          </div>
        </div>
      </header>
      {panel === "menu" && (
        <Modal
          title={menus[sub]?.label || "Menu"}
          side="left"
          close={() => open("")}
        >
          <div className="mobileNav turnMobile" ref={rootMenu}>
            {sub ? (
              <>
                <button
                  type="button"
                  className="turnBack"
                  onClick={() => select("")}
                >
                  <ChevronLeft size={18} /> Back
                </button>
                <a className="turnBrowse" href={menus[sub].url}>
                  All {menus[sub].label} <ArrowRight size={18} />
                </a>
                <MenuGroups menu={menus[sub]} />
              </>
            ) : (
              <>
                {items.map((k) => {
                  const item = menus[k];
                  return item.groups?.some((g) => g.links.length) ? (
                    <button
                      key={k}
                      type="button"
                      data-menu={k}
                      onClick={() => select(k)}
                    >
                      {item.picks?.[0] && (
                        <img
                          src={
                            item.picks[0].media[item.picks[0].colors[0]][0].src
                          }
                          title={
                            item.picks[0].media[item.picks[0].colors[0]][0]
                              .title
                          }
                          alt=""
                        />
                      )}
                      {item.label}
                      <ChevronRight size={18} />
                    </button>
                  ) : (
                    <a
                      key={k}
                      href={item.url}
                      className={k === "sale" ? "sale" : undefined}
                    >
                      {item.label}
                    </a>
                  );
                })}
                <a href="/shop">Shop all</a>
                {allCollections.map(([label, url]) => (
                  <a key={url} href={url}>
                    {label}
                  </a>
                ))}
                <a href="/account">My account</a>
                <a href="/track">Track order</a>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
function SearchDialog() {
  const { c, open } = useShop(),
    [q, set] = useState(""),
    [index, highlight] = useState(-1),
    r = routes(c),
    { rows, approx } = match(c.products, c, new URLSearchParams({ q })),
    matches = Object.values(r)
      .filter((x) => q.trim() && x.name.toLowerCase().includes(q.toLowerCase()))
      .slice(0, 3);
  const suggestions = (
    !q.trim() && r[motorPath] ? rows.filter(({ p }) => isMotor(p)) : rows
  ).slice(0, 5);
  return (
    <Modal title="Search" close={() => open("")} side="right">
      <form
        action="/search"
        className="searchbar"
        onKeyDown={(e) => {
          if (["ArrowUp", "ArrowDown"].includes(e.key)) {
            e.preventDefault();
            highlight(
              Math.min(
                suggestions.length - 1,
                Math.max(-1, index + (e.key === "ArrowUp" ? -1 : 1)),
              ),
            );
          }
          if (e.key === "Enter" && suggestions[index]) {
            e.preventDefault();
            const { p, v, size } = suggestions[index];
            location.href = link(p, v.color, size);
          }
        }}
      >
        <input
          aria-label="Search products"
          name="q"
          maxLength={90}
          placeholder="Try Cadillac, rally jacket or racing cap"
          autoFocus
          value={q}
          onChange={(e) => {
            set(e.target.value);
            highlight(-1);
          }}
        />
        <button aria-label="Find">
          <Search />
        </button>
      </form>
      <div className="chips">
        {matches.map((x) => (
          <a key={x.path} href={x.path}>
            {x.name}
          </a>
        ))}
      </div>
      <h3>
        {approx
          ? "Closest matches"
          : !q
            ? "Explore the collection"
            : rows.length + (rows.length === 1 ? " design" : " designs")}
      </h3>
      {suggestions.map(({ p, v, size }, i) => (
        <a
          className={"suggest " + (i === index ? "chosen" : "")}
          href={link(p, v.color, size)}
          key={p.id}
        >
          <img
            src={p.media[v.color][0].src}
            title={p.media[v.color][0].title}
            alt=""
          />
          <div>
            {p.name}
            <small>
              {v.color === "As shown" ? "" : v.color} {size} ·{" "}
              {money(v.priceCents, c.settings)}
            </small>
          </div>
          <ArrowUpRight size={17} />
        </a>
      ))}
      {!rows.length && (
        <p>Try a car make, a jacket style or a different size.</p>
      )}
      <a
        className="btn full"
        href={rows.length ? "/search?q=" + encodeURIComponent(q) : "/shop"}
      >
        {rows.length ? "View results" : "Shop all"} <ArrowRight />
      </a>
    </Modal>
  );
}
export function Frame({
  c,
  initial,
  contact,
  children,
}: {
  contact: ContactProfile;
  c: Catalog;
  initial: Shopper;
  children: React.ReactNode;
}) {
  const [panel, setPanel] = useState(""),
    [added, setAdded] = useState(""),
    [s, set] = useState(initial),
    [busy, wait] = useState(false),
    pending = useRef(false),
    [error, warn] = useState("");
  function open(name: string) {
    if (name !== "bag") setAdded("");
    warn("");
    setPanel(name);
  }
  useEffect(() => {
    function photoFallback(node: EventTarget | null) {
      if (
        !(node instanceof HTMLImageElement) ||
        !node.getAttribute("src")?.startsWith("/catalog-images/")
      )
        return;
      node.src = "/catalog-photo-pending.svg";
    }
    const failedPhoto = (event: Event) => photoFallback(event.target);
    document.addEventListener("error", failedPhoto, true);
    document
      .querySelectorAll<HTMLImageElement>('img[src^="/catalog-images/"]')
      .forEach((img) => {
        if (img.complete && !img.naturalWidth) photoFallback(img);
      });
    const loading = (e: MouseEvent) => {
      if (
        !e.defaultPrevented &&
        !e.ctrlKey &&
        !e.metaKey &&
        e.target instanceof Element &&
        e.target.closest('a[href^="/"]')
      )
        document.body.classList.add("navigating");
    };
    document.addEventListener("click", loading);
    const reload = (e: PageTransitionEvent) => {
      document.body.classList.remove("navigating");
      if (e.persisted)
        api({ action: "init" })
          .then(set)
          .catch(() => {});
    };
    window.addEventListener("pageshow", reload);
    return () => {
      document.removeEventListener("error", failedPhoto, true);
      document.removeEventListener("click", loading);
      window.removeEventListener("pageshow", reload);
    };
  }, []);
  async function update(b: object) {
    if (pending.current) return false;
    pending.current = true;
    wait(true);
    warn("");
    setAdded("");
    try {
      const next = await api(b);
      set(next);
      if (
        "action" in b &&
        b.action === "add" &&
        panel !== "bag" &&
        "item" in b
      ) {
        const { sku, qty } = b.item as Item;
        const line = next.quote.lines.find((l) => l.sku === sku);
        if (line)
          setAdded(
            qty + " × " + line.name + " · " + line.color + " / " + line.size,
          );
      }
      return true;
    } catch (e) {
      warn((e as Error).message);
      return false;
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  return (
    <Context.Provider
      value={{
        contact,
        c,
        s,
        update,
        busy,
        error,
        open,
      }}
    >
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Header panel={panel} />
      <main id="main">{children}</main>
      <Footer />
      {panel === "search" && <SearchDialog />}
      {panel === "bag" && (
        <Modal
          title="Shopping bag"
          side="right bagDrawer"
          close={() => open("")}
        >
          <Bag drawer added={added} />
        </Modal>
      )}
      {error && !panel && (
        <div className="toast" role="alert">
          {error}
          <button aria-label="Dismiss" onClick={() => warn("")}>
            <X size={17} />
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export function Favorite({ p }: { p: Product }) {
  const { s, update } = useShop(),
    yes = s.wish.includes(p.id);
  return (
    <button
      className="favorite"
      aria-label={(yes ? "Unsave " : "Save ") + p.name}
      aria-pressed={yes}
      onClick={() => update({ action: "wish", id: p.id })}
    >
      <Heart size={20} fill={yes ? "currentColor" : "none"} />
    </button>
  );
}
export function Swatches({
  p,
  color,
  pick,
}: {
  p: Product;
  color: string;
  pick: (v: string) => void;
}) {
  return (
    <div className="swatches row">
      {p.colors.map((x) => (
        <button
          key={x}
          title={x}
          aria-label={x}
          aria-pressed={color === x}
          onClick={() => pick(x)}
        >
          <span style={{ background: swatch(x) }} />
        </button>
      ))}
    </div>
  );
}
export function Price({ v }: { v: Variant }) {
  const { c } = useShop();
  return (
    <span className={"price " + (v.compareAtCents ? "sale" : "")}>
      {money(v.priceCents, c.settings)}{" "}
      {v.compareAtCents && <del>{money(v.compareAtCents, c.settings)}</del>}
    </span>
  );
}
export function Card({
  p,
  v,
  size,
  swipePhoto = true,
}: {
  p: Product;
  v?: Variant;
  size?: string;
  swipePhoto?: boolean;
}) {
  const { c, open, update, busy } = useShop(),
    [color, pick] = useState(v?.color || p.colors[0]),
    [quick, toggle] = useState(false),
    [back, flip] = useState(false),
    start = useRef(0);
  const vs = p.variants.filter((x) => x.color === color),
    chosen =
      vs.find((x) => x.size === size) || vs.find((x) => x.stock) || vs[0],
    sourced = isMotor(p) || isRacingAccessory(p),
    variablePrice = vs.some((v) => v.priceCents !== vs[0].priceCents),
    shots = p.media[color],
    href = link(p, color, size);
  async function add(v: Variant) {
    if (await update({ action: "add", item: { sku: v.sku, qty: 1 } })) {
      toggle(false);
      open("bag");
    }
  }
  return (
    <article className="card">
      <div
        className={"cardPhoto" + (sourced ? " motorPhoto" : "")}
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (
            swipePhoto &&
            shots[1] &&
            Math.abs(e.changedTouches[0].clientX - start.current) > 45
          )
            flip(!back);
        }}
      >
        <a href={href} className={back ? "flipped" : ""}>
          <img
            loading="lazy"
            src={shots[0].src}
            alt={shots[0].alt}
            title={shots[0].title}
          />
          {shots[1] && (
            <img
              loading="lazy"
              style={
                shots[1].src === shots[0].src
                  ? { transform: "scale(1.55)", transformOrigin: "43% 43%" }
                  : undefined
              }
              src={shots[1].src}
              alt={shots[1].alt}
              title={shots[1].title}
            />
          )}
        </a>
        <Favorite p={p} />
        {chosen.compareAtCents ? (
          <span className="badge">Sale</span>
        ) : (
          p.collections.includes("new-arrivals") && (
            <span className="badge dark">New</span>
          )
        )}
        {vs.some((x) => x.stock > 0) && (
          <button
            className="plus"
            disabled={busy}
            aria-label={"Quick add " + p.name}
            onClick={() => (vs.length === 1 ? add(vs[0]) : toggle(!quick))}
          >
            {quick ? <X size={18} /> : <Plus size={19} />}
          </button>
        )}
        {quick && (
          <div className="quick">
            {vs.map((x) => (
              <button
                key={x.sku}
                disabled={busy || !x.stock}
                onClick={() => add(x)}
              >
                {x.size}
                {sourced && variablePrice && (
                  <small>{money(x.priceCents, c.settings)}</small>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      <a className="cardName" href={href}>
        {p.name}
      </a>
      <div className="row between flex-wrap gap-2">
        <span>
          {sourced && variablePrice && !size ? "From " : ""}
          <Price v={chosen} />
        </span>
        {color !== "As shown" && <Swatches p={p} color={color} pick={pick} />}
      </div>
      <small>
        {chosen.stock
          ? color + (size ? " / " + size : "")
          : "Sold out" + (size ? " in " + size : "")}
      </small>
    </article>
  );
}
export function Grid({ products }: { products: Product[] }) {
  return (
    <div className="products">
      {products.map((p) => (
        <Card key={p.id} p={p} />
      ))}
    </div>
  );
}
export function Thread({
  custom,
  placements,
  set,
  p,
  color,
}: {
  custom: Custom;
  placements: string[];
  set: (x: Custom) => void;
  p: Product;
  color: string;
}) {
  const { c } = useShop(),
    s = c.settings;
  const valid = validText(custom.text),
    view = stitchView(custom.placement),
    shot = p.media[color][view] || p.media[color][0];
  function change(data: Partial<Custom>) {
    set({ ...custom, ...data, confirmed: false });
  }
  return (
    <div className="thread">
      <label className="threadField">
        <span>
          Embroidery text <small>{custom.text.length} / 12</small>
        </span>
        <input
          type="text"
          maxLength={12}
          value={custom.text}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!custom.text && !valid}
          placeholder="Name, initials or number"
          onChange={(e) => change({ text: e.target.value })}
        />
      </label>
      <small className={custom.text && !valid ? "error" : ""}>
        Include a letter A–Z or a number. Spaces, apostrophes, periods and
        hyphens are welcome.
      </small>
      <fieldset>
        <legend>Placement</legend>
        <div className="designChoices">
          {placements.map((place) => (
            <button
              type="button"
              key={place}
              onClick={() => change({ placement: place })}
              aria-pressed={custom.placement === place}
            >
              {placementName(place)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Lettering</legend>
        <div className="designChoices">
          {lettering.map((font) => (
            <button
              type="button"
              className={"font" + font}
              key={font}
              aria-pressed={(custom.font || "Block") === font}
              onClick={() => change({ font })}
            >
              {font}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Text size</legend>
        <div className="designChoices">
          {textSizes.map((scale) => (
            <button
              type="button"
              key={scale}
              aria-pressed={(custom.scale || "Standard") === scale}
              onClick={() => change({ scale })}
            >
              {scale}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Thread color · {custom.thread}</legend>
        <div className="spools">
          {c.rules.threads.map((thread) => (
            <button
              type="button"
              aria-label={thread + " thread"}
              title={thread}
              key={thread}
              aria-pressed={custom.thread === thread}
              onClick={() => change({ thread })}
            >
              <span style={{ backgroundColor: colors[thread] || thread }} />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="threadProof">
        <LetterPhoto
          id={p.id}
          shot={shot}
          custom={valid ? custom : undefined}
        />
        <LetterPhoto
          id={p.id}
          shot={shot}
          custom={valid ? custom : undefined}
          close
        />
      </div>
      <small aria-live="polite">
        {valid ? embroiderySummary(custom) : "Your lettering will appear here."}{" "}
        · Placement preview. Longer names scale to fit.
      </small>
      <p>
        +{money(s.embroidery, s)} per item · {c.rules.days} extra business days.
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={custom.confirmed}
          disabled={!valid}
          onChange={(e) =>
            set({
              ...custom,
              text: custom.text.trim(),
              confirmed: e.target.checked,
            })
          }
        />
        I confirm the spelling, thread and placement
      </label>
    </div>
  );
}
export function Totals({
  q,
  showDelivery = true,
}: {
  q: Quote;
  showDelivery?: boolean;
}) {
  const { c } = useShop(),
    m = (x: number) =>
      money(x, {
        locale: c.settings.locale,
        currency: q.currency || c.settings.currency,
      });
  return (
    <div className="totals" aria-live="polite" aria-atomic="true">
      {[
        ["Merchandise", m(q.subtotal)],
        ["Embroidery", q.fees ? m(q.fees) : ""],
        ["Discount · " + q.code, q.discount ? "−" + m(q.discount) : ""],
        [
          q.express ? "Express shipping" : "Standard shipping",
          q.shipping ? m(q.shipping) : "Free",
        ],
        ["Sales tax", q.tax || q.taxConfigured ? m(q.tax) : ""],
        ["Total (" + (q.currency || c.settings.currency) + ")", m(q.total)],
      ]
        .filter((x) => x[1])
        .map(([label, value]) => (
          <div className="row between" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      {q.sale + q.discount > 0 && (
        <small className="bagSavings">You save {m(q.sale + q.discount)}</small>
      )}
      {showDelivery && (
        <p className="bagDelivery">
          <Truck size={18} />
          <span>
            Estimated delivery in {q.eta}
            {q.slow && ". Includes embroidery time."}
          </span>
        </p>
      )}
    </div>
  );
}

export function Coupon({ express = false }: { express?: boolean }) {
  const { s, update, busy } = useShop(),
    [code, set] = useState(""),
    active = s.cart.code;
  return (
    <div className="bagCoupon">
      <form
        className="inlineForm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await update({
              action: "coupon",
              code: active ? "" : code.trim(),
              express,
            })
          )
            set("");
        }}
      >
        <input
          aria-label="Discount code"
          placeholder="Discount code"
          autoComplete="off"
          spellCheck={false}
          maxLength={30}
          disabled={!!active || busy}
          value={active || code}
          onChange={(e) => set(e.target.value)}
        />
        <button disabled={busy || (!active && !code.trim())}>
          {active ? "Remove" : "Apply"}
        </button>
      </form>
      <small role="status">
        {active
          ? s.quote.discount
            ? "Discount applied to regular-priced items."
            : "No discount applied. Check the code and eligible items."
          : "Excludes sale items, embroidery and shipping."}
      </small>
    </div>
  );
}

function skuCounts(q: Quote) {
  const units = new Map<string, number>();
  for (const { sku, qty } of q.lines)
    units.set(sku, (units.get(sku) || 0) + qty);
  return units;
}

// Different embroidery designs draw from the same physical SKU.
export function bagIssues(q: Quote, units = skuCounts(q)) {
  return q.lines.map(({ sku, stock, custom, placements }) => {
    if (!stock) return "Sold out. Choose another option or remove this item.";
    const count = units.get(sku) || 0;
    if (count > Math.min(stock, 50))
      return stock <= 50
        ? "Only " +
            stock +
            " available. Reduce the quantity across all designs of this option."
        : "Limit of 50 per option. Reduce the quantity to continue.";
    if (custom && !placements.includes(custom.placement))
      return "This placement is unavailable. Update or remove the embroidery.";
    return "";
  });
}

export function Bag({
  drawer = false,
  added = "",
}: {
  drawer?: boolean;
  added?: string;
}) {
  const { s, c, update, busy, error, open } = useShop(),
    q = s.quote,
    m = (x: number) => money(x, c.settings),
    [draft, setEdit] = useState<{
      index: number;
      original: string;
      sku: string;
      custom: Custom;
    }>(),
    // Another bag view may have removed or combined the item being edited.
    edit =
      draft && draft.original === JSON.stringify(s.cart.items[draft.index])
        ? draft
        : undefined,
    [removed, setRemoved] = useState<{ name: string; item: Item }>(),
    units = skuCounts(q),
    issues = bagIssues(q, units),
    count = q.lines.reduce((n, l) => n + l.qty, 0),
    blocked = busy || !!edit || issues.some(Boolean);

  async function modify(index: number, item: Item | null) {
    const before = s.cart.items[index];
    if (
      await update({
        action: "change",
        index,
        before,
        item,
        express: q.express,
      })
    ) {
      setEdit(undefined);
      if (!item) setRemoved({ name: q.lines[index].name, item: before });
    }
  }
  const undo = removed && (
    <div className="bagRemoved" role="status">
      <span>Removed {removed.name}</span>
      <button
        className="under bagUndo"
        disabled={busy || !!edit}
        onClick={async () => {
          if (
            await update({
              action: "add",
              item: removed.item,
              express: q.express,
            })
          )
            setRemoved(undefined);
        }}
      >
        Undo
      </button>
    </div>
  );
  const errorMessage = error && drawer && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  if (!q.lines.length)
    return (
      <div className="empty bagEmpty">
        {undo}
        {errorMessage}
        <ShoppingBag size={42} strokeWidth={1.4} />
        <h2>Your bag is empty</h2>
        <p>Find your next racing jacket or explore caps and pit crew gear.</p>
        <a
          className="btn"
          href={c.products.some(isMotor) ? motorPath : "/shop"}
        >
          Shop jackets <ArrowRight size={18} />
        </a>
        <div>
          <a className="under" href="/accessories">
            Shop accessories
          </a>
        </div>
        {s.wish.length > 0 && (
          <a className="under" href="/wishlist">
            View saved items ({s.wish.length})
          </a>
        )}
      </div>
    );
  const summary = (
    <div className="bagBreakdown">
      {!drawer && <h2>Order summary</h2>}
      <Coupon express={q.express} />
      <Totals q={q} />
    </div>
  );
  const action = (
    <div className="bagCheckout">
      {errorMessage}
      {edit ? (
        <small>Save or cancel your embroidery changes to continue.</small>
      ) : (
        issues.some(Boolean) && (
          <small className="error">
            Review the highlighted items to continue.
          </small>
        )
      )}
      {blocked ? (
        <button disabled className="btn full">
          {busy ? "Updating bag…" : "Checkout"}
        </button>
      ) : (
        <a
          href="/checkout"
          className="btn full"
          onClick={(e) => {
            if (
              drawer &&
              location.pathname === "/checkout" &&
              !e.metaKey &&
              !e.ctrlKey
            ) {
              e.preventDefault();
              open("");
            }
          }}
        >
          Checkout · {m(q.total)} <ArrowRight size={18} />
        </a>
      )}
      <div className="row between bagNext">
        {drawer ? (
          <>
            <button className="under" onClick={() => open("")}>
              Continue shopping
            </button>
            <a className="under" href="/cart">
              View bag
            </a>
          </>
        ) : (
          <>
            <a className="under" href="/shop">
              Continue shopping
            </a>
            <a className="under" href="/shipping">
              US shipping rates
            </a>
            <a className="under" href="/returns">
              Returns & refunds
            </a>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="bag storeBag" aria-busy={busy}>
      <div className="bagItems">
        {added && (
          <div className="bagAdded" role="status">
            <CheckCircle2 size={19} />
            <span>
              <strong>Added to bag</strong>
              {added}
            </span>
          </div>
        )}
        {undo}
        <div className="bagFreight">
          <div className="row between">
            <a href="/shipping">
              {q.free > 0 && c.settings.standard > 0 ? (
                <>
                  Add <b>{m(q.free)}</b> for free standard shipping
                </>
              ) : (
                <>
                  <b>Free standard shipping</b> on this bag
                </>
              )}
            </a>
            <span aria-live="polite">
              {count} {count === 1 ? "item" : "items"}
            </span>
          </div>
          {c.settings.threshold > 0 && c.settings.standard > 0 && (
            <div className="bagProgress" aria-hidden>
              <span
                style={{
                  width: 100 * (1 - q.free / c.settings.threshold) + "%",
                }}
              />
            </div>
          )}
        </div>
        {q.lines.map((l, i) => {
          const product = c.products.find((p) => p.id === l.id);
          const href = product
            ? link(product, l.color, l.size)
            : "/products/" + l.slug;
          const active = edit?.index === i ? edit : undefined;
          const shots = product?.media[l.color];
          const shot = shots?.[
            l.custom ? stitchView(l.custom.placement) : 0
          ] || { src: l.image, alt: l.name };
          const item = s.cart.items[i];
          const atLimit = (units.get(l.sku) || 0) >= Math.min(l.stock, 50);
          const saved = s.wish.includes(l.id);
          function personalize(sku: string) {
            setEdit({
              index: i,
              original: JSON.stringify(item),
              sku,
              custom: l.custom
                ? { ...l.custom, confirmed: false }
                : {
                    text: "",
                    placement: l.placements[0],
                    thread: c.rules.threads[0],
                    confirmed: false,
                  },
            });
          }
          return (
            <div className="bagItem" key={i} role="group" aria-label={l.name}>
              <a className="bagPhoto" href={href}>
                <LetterPhoto id={l.id} shot={shot} custom={l.custom} />
              </a>
              <div className="bagDetail">
                <div className="bagName">
                  <a href={href}>{l.name}</a>
                  <strong>{m((l.price + l.fee) * l.qty)}</strong>
                </div>
                {product && product.variants.length > 1 ? (
                  <select
                    className="bagVariant"
                    aria-label={"Color and size for " + l.name}
                    value={active?.sku || l.sku}
                    disabled={busy || !!edit}
                    onChange={(e) => {
                      const sku = e.target.value;
                      if (
                        l.custom &&
                        product.variants.find((v) => v.sku === sku)?.color !==
                          l.color
                      )
                        personalize(sku);
                      else void modify(i, { ...item, sku });
                    }}
                  >
                    {product.variants.map((v) => {
                      const left =
                        Math.min(v.stock, 50) -
                        (units.get(v.sku) || 0) +
                        (v.sku === l.sku ? l.qty : 0);
                      return (
                        <option
                          key={v.sku}
                          value={v.sku}
                          disabled={left < l.qty}
                        >
                          {v.color} / {v.size}
                          {v.priceCents !== l.price && " · " + m(v.priceCents)}
                          {left < l.qty &&
                            (left > 0
                              ? " · Only " + left + " left"
                              : v.stock
                                ? " · Limit reached"
                                : " · Sold out")}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <small>
                    {l.color} / {l.size}
                  </small>
                )}
                {(l.qty > 1 || l.custom || l.original > l.price) && (
                  <small>
                    {l.original > l.price && <del>{m(l.original)} </del>}
                    {m(l.price)} each
                    {l.custom && " + " + m(l.fee) + " embroidery"}
                  </small>
                )}
                {l.custom && (
                  <small className="bagStitch">
                    {embroiderySummary(l.custom)}
                  </small>
                )}
                {issues[i] && (
                  <p className="error" role="alert">
                    {issues[i]}
                  </p>
                )}
                <div className="row between bagTools">
                  <div className="qty row">
                    <button
                      disabled={busy || !!edit || l.qty === 1}
                      aria-label="Decrease quantity"
                      onClick={() =>
                        modify(i, { ...item, qty: Math.min(50, l.qty - 1) })
                      }
                    >
                      <Minus />
                    </button>
                    <span aria-live="polite">{l.qty}</span>
                    <button
                      disabled={busy || !!edit || atLimit}
                      aria-label="Increase quantity"
                      onClick={() => modify(i, { ...item, qty: l.qty + 1 })}
                    >
                      <Plus />
                    </button>
                  </div>
                  <div className="row">
                    <button
                      aria-label={(saved ? "Unsave " : "Save ") + l.name}
                      aria-pressed={saved}
                      disabled={busy || !!edit}
                      title={
                        saved ? "Remove from wishlist" : "Save to wishlist"
                      }
                      onClick={() =>
                        update({ action: "wish", id: l.id, express: q.express })
                      }
                    >
                      <Heart size={17} fill={saved ? "currentColor" : "none"} />
                    </button>
                    <button
                      aria-label={"Remove " + l.name}
                      title="Remove from bag"
                      disabled={busy || !!edit}
                      onClick={() => modify(i, null)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
                {product && (l.placements.length > 0 || l.custom) && (
                  <button
                    className="under bagPersonalize"
                    disabled={busy || (!!edit && !active)}
                    aria-expanded={!!active}
                    onClick={() =>
                      active ? setEdit(undefined) : personalize(l.sku)
                    }
                  >
                    {active
                      ? "Cancel edit"
                      : l.custom
                        ? "Edit embroidery"
                        : "Personalize"}
                  </button>
                )}
              </div>
              {active && product && (
                <div className="span">
                  {active.sku !== l.sku && (
                    <p>
                      Confirm the embroidery on your new color before saving.
                    </p>
                  )}
                  {l.placements.length > 0 && (
                    <Thread
                      p={product}
                      color={
                        product.variants.find((v) => v.sku === active.sku)
                          ?.color || l.color
                      }
                      custom={active.custom}
                      placements={l.placements}
                      set={(custom) => setEdit({ ...active, custom })}
                    />
                  )}
                  <div className="row gap-4">
                    {l.placements.length > 0 && (
                      <button
                        className="btn"
                        disabled={
                          busy ||
                          !active.custom.confirmed ||
                          !active.custom.text.trim() ||
                          !l.placements.includes(active.custom.placement)
                        }
                        onClick={() =>
                          modify(i, {
                            sku: active.sku,
                            qty: l.qty,
                            custom: active.custom,
                          })
                        }
                      >
                        Save
                      </button>
                    )}
                    {l.custom && (
                      <button
                        className="under"
                        disabled={busy}
                        onClick={() =>
                          modify(i, { sku: active.sku, qty: l.qty })
                        }
                      >
                        Remove embroidery
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {drawer && summary}
      </div>
      {drawer ? (
        action
      ) : (
        <div className="bagSummary">
          {summary}
          {action}
        </div>
      )}
    </div>
  );
}
export function Empty({ name }: { name: string }) {
  return (
    <div className="empty">
      <h2>{name}</h2>
      <p>Explore all jackets, apparel and accessories.</p>
      <a className="btn" href="/shop">
        Shop all <ArrowRight />
      </a>
    </div>
  );
}
export function Saved({
  recent = false,
  except = "",
}: {
  recent?: boolean;
  except?: string;
}) {
  const { s, c } = useShop(),
    items = (recent ? s.recent : s.wish).flatMap((id) =>
      c.products.filter((p) => p.id === id && id !== except),
    );
  return items.length ? (
    except ? (
      <section className="section">
        <Title name="Recently viewed" />
        <Grid products={items.slice(0, 4)} />
      </section>
    ) : (
      <Grid products={items} />
    )
  ) : except ? null : (
    <Empty name={recent ? "No recent items" : "No saved items yet"} />
  );
}
export function Title({
  name,
  href,
  text,
}: {
  name: string;
  href?: string;
  text?: string;
}) {
  return (
    <div className="titleRow row between">
      <h2>
        <i className="stripes" />
        {name}
      </h2>
      {href && (
        <a href={href}>
          {text || "View all"} <MoveRight size={20} />
        </a>
      )}
    </div>
  );
}
export function BusinessContact({
  placement = "page",
}: {
  placement?: "page" | "footer" | "checkout" | "policy";
}) {
  const { contact: details } = useShop();
  if (!details) return null;
  const { sample, legal, address, contact, phone, supportHours } = details;
  return (
    <section
      className={"businessBlock business-" + placement}
      aria-label="Business contact details"
    >
      {placement === "page" && <h2>Business details</h2>}
      {sample && (
        <div className="previewTag">Sample details · Local preview only</div>
      )}
      <address>
        <div>
          <MapPin aria-hidden="true" />
          <span>
            <strong>{legal}</strong>
            {address}
          </span>
        </div>
        <div>
          <Mail aria-hidden="true" />
          {sample ? (
            <span>{contact}</span>
          ) : (
            <a className="under" href={"mailto:" + contact}>
              {contact}
            </a>
          )}
        </div>
        <div>
          <Phone aria-hidden="true" />
          {sample ? (
            <span>{phone}</span>
          ) : (
            <a className="under" href={"tel:" + phone.replace(/[^+0-9]/g, "")}>
              {phone}
            </a>
          )}
        </div>
        <div>
          <Clock3 aria-hidden="true" />
          <span>{supportHours}</span>
        </div>
      </address>
      {sample && placement !== "footer" && (
        <small className="previewHint">
          Use the{" "}
          <a className="under" href="/contact#message">
            contact form
          </a>{" "}
          for help. These sample contacts are inactive.
        </small>
      )}
    </section>
  );
}
function Footer() {
  const { c } = useShop(),
    s = c.settings;
  return (
    <>
      <div className="wrap support">
        {[
          [
            Truck,
            "US delivery",
            "Free from " + money(s.threshold, s),
            "/shipping",
          ],
          [
            RotateCcw,
            "Returns & refunds",
            "Get help with an order",
            "/returns",
          ],
          [Ruler, "Find your fit", "How to measure", "/sizing"],
        ].map(([Icon, a, b, url], i) => {
          const Symbol = Icon as typeof Truck;
          return (
            <a key={i} href={String(url)}>
              <Symbol />
              <span>
                {String(a)}
                <small>{String(b)}</small>
              </span>
            </a>
          );
        })}
      </div>
      <footer>
        <div className="wrap">
          <div className="footGrid">
            <div>
              <Brand />
              <p>
                Racing, varsity and bomber jackets. Custom embroidery on
                selected styles.
              </p>
              <BusinessContact placement="footer" />
            </div>
            {Object.entries({
              Shop: {
                "Racing jackets": motorPath,
                "New racing arrivals": "/collections/racing-arrivals",
                "Racing team shirts": "/collections/team-shirts",
                "Hats & accessories": "/accessories",
                [s.brand + " Originals"]: originalsPath,
                Embroidery: "/personalize",
                "All jackets": "/jackets",
                "Shop all": "/shop",
                "Recently viewed": "/recently-viewed",
              },
              "Customer care": {
                "Contact us": "/contact",
                "Track an order": "/track",
                "My account": "/account",
                "Jacket buying guide": guidePath,
                "Size guide": "/sizing",
                "Garment care": "/care",
                FAQ: "/faq",
              },
              "About & policies": {
                "About us": "/about",
                "Shipping policy": "/shipping",
                "Returns & refunds": "/returns",
                "Payment & cancellation": "/payments",
                "Privacy & cookies": "/privacy",
                "Terms & conditions": "/terms",
              },
            }).map(([title, links]) => (
              <div key={title}>
                <b>{title}</b>
                {Object.entries(links).map(([name, url]) => (
                  <a href={url} key={url}>
                    {name}
                  </a>
                ))}
              </div>
            ))}
          </div>
          <div className="fine">
            {confirmed(s) ? s.legal : s.brand} · {s.currency} · US shipping
          </div>
        </div>
      </footer>
    </>
  );
}
