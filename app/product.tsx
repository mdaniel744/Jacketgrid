"use client";
import "./purchase.css";
import { paymentsIntro } from "../lib/policies";
import {
  originalFocus,
  previewSource,
  framePhoto,
  detailScale,
} from "../lib/originals";
import { ProductFacts, ProductTags, garmentDetails } from "./merchandise";
import { routes, shopPath, originalsEdits } from "../lib/shop";
import { LetterPhoto, stitchView } from "./stitch";
import {
  timeline,
  shippingWindow,
  isMotor,
  isRacingAccessory,
  makePath,
  motorPath,
  originalsPath,
  racingCapsPath,
  racingAccessoriesPath,
  pitCrewPath,
  validText,
} from "../lib/model";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  Truck,
  Minus,
  Plus,
  Ruler,
  ShoppingBag,
} from "lucide-react";
import {
  type Custom,
  type Product,
  link,
  money,
  optionsFor,
  position,
  resolve,
  slug,
} from "../lib/model";
import {
  useShop,
  Favorite,
  Grid,
  Price,
  Swatches,
  Thread,
  Title,
  Modal,
  Saved,
  api,
  track,
} from "./client";

function fitInquiryUrl(p: Product, color: string, size: string) {
  const variant = p.variants.find((v) => v.color === color && v.size === size);
  const query = new URLSearchParams({ product: p.slug, color: slug(color) });
  if (variant) query.set("variant", variant.sku);
  query.set("ask", "fit");
  return "/contact?" + query + "#message";
}

const sizeKey = (size: string) =>
  size.replace(/^X{2,}L$/, (label) => label.length - 1 + "XL");

function Guide({
  p,
  color,
  size,
}: {
  p: Product;
  color: string;
  size: string;
}) {
  const { c } = useShop(),
    unverifiedSleeve =
      garmentDetails(
        p,
        c.categories.find((x) => x.key === p.category)!,
        color,
      ).sleeves === "Long",
    [inch, set] = useState(false),
    [chest, change] = useState(""),
    sizes = [...new Set(p.variants.map((x) => x.size))],
    row = p.chart.findIndex((x) => x[0] >= +chest * (inch ? 2.54 : 1));
  if (p.drop) {
    const rows = p.drop.measurements.filter((r) =>
      p.variants.some(
        (v) => v.color === color && sizeKey(v.size) === sizeKey(r.size),
      ),
    );
    const shoulder = rows.some((r) => r.shoulder != null);
    const fmt = (cm?: number) =>
      cm == null ? "—" : inch ? (cm / 2.54).toFixed(1) : cm;
    return (
      <div className="guide garmentGuide">
        <p>{p.name}</p>
        <button className="under" onClick={() => set(!inch)}>
          {inch ? "Show centimeters" : "Show inches"}
        </button>
        <div className="scroller">
          <table>
            <caption>
              Garment measurements in {inch ? "inches" : "centimeters"}
            </caption>
            <thead>
              <tr>
                <th scope="col">Size</th>
                <th scope="col">Chest</th>
                <th scope="col">Length</th>
                {shoulder && <th scope="col">Shoulder</th>}
                <th scope="col">Sleeve</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.size}
                  aria-current={sizeKey(r.size) === sizeKey(size)}
                >
                  <th scope="row">{r.size}</th>
                  <td>{fmt(r.chest)}</td>
                  <td>{fmt(r.length)}</td>
                  {shoulder && <td>{fmt(r.shoulder)}</td>}
                  <td>{fmt(r.sleeve)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Lay a similar garment flat and measure across the chest just below the
          armholes. Double that width to compare with the chest column.
        </p>
        <small>
          Measurements from {p.drop.seller}.{" "}
          <a className="under" href={fitInquiryUrl(p, color, size)}>
            Ask about fit
          </a>
        </small>
      </div>
    );
  }
  if (isMotor(p)) {
    const fmt = (cm: number) =>
      String(Number((cm / (inch ? 2.54 : 1)).toFixed(1)));
    return (
      <div className="guide">
        <p>
          {p.name} · Adult jacket measurements in{" "}
          {inch ? "inches" : "centimeters"}
        </p>
        <button className="under" onClick={() => set(!inch)}>
          {inch ? "Show centimeters" : "Show inches"}
        </button>
        <p>
          Use the first column after size for your body. The remaining
          measurements are for a zipped jacket laid flat. Compare them with a
          jacket you already wear.
        </p>
        <div className="scroller">
          <table>
            <thead>
              <tr>
                <th>Size</th>
                <th>Body chest</th>
                <th>Flat width</th>
                <th>Shoulder</th>
                <th>Length</th>
                <th>Sleeve</th>
              </tr>
            </thead>
            <tbody>
              {p.chart.map(([max, ...flat], i) => (
                <tr key={sizes[i]}>
                  <th>{sizes[i]}</th>
                  <td>
                    {fmt(max - 5.08)}–{fmt(max)}
                  </td>
                  {flat.map((cm, j) => (
                    <td key={j}>{fmt(cm)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Measure the width between the underarm seams. Measure the shoulder
          across the back and the sleeve from the shoulder seam to the cuff.
        </p>
        <small>
          Race Car Jackets adult size guide. Between ranges?{" "}
          <a className="under" href="/contact">
            Ask about fit
          </a>{" "}
          before adding a name.
        </small>
      </div>
    );
  }
  return (
    <div className="guide">
      <p>
        {p.name} · {p.fit} fit · Approximate measurements
      </p>
      <button
        className="under"
        onClick={() => {
          set(!inch);
          change("");
        }}
      >
        {inch ? "Show centimeters" : "Show inches"}
      </button>
      <div className="scroller">
        <table>
          <thead>
            <tr>
              <th>Size</th>
              <th>Body chest</th>
              <th>Flat width</th>
              <th>Shoulder</th>
              <th>Length</th>
              <th>Sleeve</th>
            </tr>
          </thead>
          <tbody>
            {p.chart.slice(0, sizes.length).map((x, i) => (
              <tr key={i}>
                <th>{sizes[i]}</th>
                {x.map((v, j) => (
                  <td key={j}>
                    {unverifiedSleeve && j === 4
                      ? "Unconfirmed"
                      : inch
                        ? (v / 2.54).toFixed(1)
                        : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Measurements in {inch ? "inches" : "centimeters"}. Body chest is
        circumference. All other columns measure the garment laid flat.
      </p>
      {unverifiedSleeve && (
        <p>
          The {color.toLowerCase()} version has long sleeves.{" "}
          <a className="under" href="/contact">
            Ask for your sleeve measurement
          </a>{" "}
          before ordering.
        </p>
      )}
      <p>{c.policies.sizing}</p>
      <label>
        Your chest ({inch ? "in" : "cm"})
        <input
          type="number"
          min="1"
          value={chest}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      {chest && (
        <p>
          {row >= 0 && +chest > 0
            ? "Try " +
              sizes[row] +
              ". This is the first size covering that chest measurement in this " +
              p.fit?.toLowerCase() +
              " cut."
            : "Outside this size chart. Contact us for help."}
        </p>
      )}
    </div>
  );
}
function Magnifier({ children }: { children: React.ReactNode }) {
  const [zoom, setZoom] = useState(1);
  const [focus, move] = useState([50, 50]);
  const clamp = (n: number) => Math.max(0, Math.min(n, 100));
  function point(e: React.PointerEvent<HTMLDivElement>) {
    if (zoom === 1) return;
    const b = e.currentTarget.getBoundingClientRect();
    move([
      clamp(((e.clientX - b.left) * 100) / b.width),
      clamp(((e.clientY - b.top) * 100) / b.height),
    ]);
  }
  return (
    <>
      <div
        className="enlarge"
        data-zoom={zoom > 1}
        role="group"
        aria-label="Image detail. Use arrow keys to pan when zoomed."
        tabIndex={0}
        style={
          {
            "--focus": focus.join("% ") + "%",
            "--magnification": zoom,
          } as React.CSSProperties
        }
        onPointerDown={point}
        onPointerMove={point}
        onKeyDown={(e) => {
          if (zoom === 1 || !e.key.startsWith("Arrow")) return;
          e.preventDefault();
          move([
            clamp(
              focus[0] +
                (e.key === "ArrowLeft" ? -10 : e.key === "ArrowRight" ? 10 : 0),
            ),
            clamp(
              focus[1] +
                (e.key === "ArrowUp" ? -10 : e.key === "ArrowDown" ? 10 : 0),
            ),
          ]);
        }}
      >
        {children}
      </div>
      <div className="zoomTools">
        {[1, 2, 3].map((z) => (
          <button
            key={z}
            aria-pressed={zoom === z}
            onClick={() => {
              setZoom(z);
              move([50, 50]);
            }}
          >
            {z}×
          </button>
        ))}
      </div>
      <small className="text-center mt-2">
        {zoom > 1
          ? "Move over the image or use arrow keys to inspect details."
          : "Choose a magnification to inspect the stitching."}
      </small>
    </>
  );
}
export function ProductPage({
  product: p,
  query,
  reviews,
}: {
  product: Product;
  query: string;
  reviews: string[];
}) {
  const { c, s: shopper, open, busy, update } = useShop(),
    id = p.id,
    cat = c.categories.find((x) => x.key === p.category)!,
    theme = c.themes.find((x) => x.key === p.theme)!,
    s = c.settings;
  const [{ color, size, view }, set] = useState(() =>
      optionsFor(p, new URLSearchParams(query)),
    ),
    [custom, edit] = useState<Custom>(),
    [quantity, setQuantity] = useState(1),
    [adding, setAdding] = useState(false),
    [modal, show] = useState(""),
    [hint, warn] = useState(""),
    start = useRef(0),
    thumbStrip = useRef<HTMLDivElement>(null),
    sizeRef = useRef<HTMLDivElement>(null);
  const vs = p.variants.filter((v) => v.color === color),
    selected = vs.find((v) => v.size === size),
    available = vs.filter((v) => v.stock > 0),
    v =
      selected ||
      (available.length ? available : vs).reduce((a, b) =>
        a.priceCents <= b.priceCents ? a : b,
      ),
    lines = shopper.quote.lines.filter((line) => line.sku === selected?.sku),
    inCart = lines.reduce((sum, line) => sum + line.qty, 0),
    stock = lines[0]?.stock ?? selected?.stock ?? 0,
    limit = Math.min(50, stock),
    remaining = Math.max(0, limit - inCart),
    qty = Math.min(quantity, remaining || 1),
    unavailable = size ? !stock : !available.length,
    cartFull = inCart > 0 && !remaining,
    shots = p.media[color],
    index = shots[view] ? view : 0,
    shot = shots[index],
    motor = isMotor(p),
    accessory = isRacingAccessory(p),
    sourced = motor || accessory,
    makeUrl = shopPath(c, makePath(theme)),
    modelUrl = shopPath(c, resolve(theme).vehicle),
    seriesUrl = shopPath(c, resolve(theme).series),
    cap = accessory && p.category === "cap",
    teamShirt = accessory && !!p.drop,
    collection = cap
      ? racingCapsPath
      : teamShirt
        ? "/collections/team-shirts"
        : pitCrewPath,
    collectionLabel = cap
      ? "Racing caps"
      : teamShirt
        ? "Team shirts"
        : "Pit crew apparel",
    hasGuide = p.drop
      ? p.drop.measurements.some((r) =>
          vs.some((variant) => sizeKey(variant.size) === sizeKey(r.size)),
        )
      : !!p.chart.length,
    names = shots.map(
      (item, i) =>
        item.view ||
        (p.drop
          ? "Photo " + (i + 1)
          : accessory
            ? item.alt.split(" · ")[2]?.trim() || "View " + (i + 1)
            : ["Front", "Back", "Detail", "Fit"][i] || "View " + (i + 1)),
    ),
    detailIndex = shots.findIndex(
      (photo, i) => i > 0 && photo.src === shots[0].src,
    ),
    detailFocus = originalFocus(shots[0].src),
    credit = [
      shot.src.startsWith("/media/")
        ? ""
        : p.drop
          ? "Image from " + p.drop.seller
          : sourced
            ? "Image from Race Car Jackets"
            : p.unverified && p.id.startsWith("T27-")
              ? "Generated product illustration"
              : "",
      index === detailIndex ? "Detail view enlarged" : "",
    ]
      .filter(Boolean)
      .join(" · "),
    format = p.format || (vs.length === 1 ? v.size : ""),
    { closure } = garmentDetails(p, cat, color),
    choices = position(p, c.rules),
    m = (n: number) => money(n, s),
    cost = v.priceCents + (custom ? s.embroidery : 0),
    related = sourced
      ? c.products
          .filter(
            (x) =>
              x.id !== p.id &&
              (motor
                ? isMotor(x)
                : isRacingAccessory(x) &&
                  (x.category === "cap") === cap &&
                  (!teamShirt || !!x.drop)),
          )
          .sort((a, b) => {
            const rank = (x: Product) => {
              const t = c.themes.find((y) => y.key === x.theme);
              return t?.make === theme.make
                ? 0
                : t?.series === theme.series
                  ? 1
                  : 2;
            };
            return rank(a) - rank(b);
          })
      : c.products
          .filter((x) => x.theme === p.theme && x.id !== p.id)
          .sort(
            (a, b) =>
              Number(a.category === p.category) -
              Number(b.category === p.category),
          ),
    pairings = sourced
      ? c.products
          .filter((x) => (motor ? isRacingAccessory(x) : isMotor(x)))
          .sort((a, b) => {
            const sameMake = (x: Product) =>
              c.themes.find((t) => t.key === x.theme)?.make === theme.make;
            return Number(sameMake(b)) - Number(sameMake(a));
          })
          .slice(0, 4)
      : [];
  useEffect(() => {
    const strip = thumbStrip.current;
    if (!strip || !p.drop) return;
    const active = strip.children[index] as HTMLElement | undefined;
    if (!active) return;
    // Keep the selected shot visible when swiping through longer galleries.
    const left = active.offsetLeft,
      right = left + active.offsetWidth;
    if (left < strip.scrollLeft) strip.scrollLeft = left;
    else if (right > strip.scrollLeft + strip.clientWidth)
      strip.scrollLeft = right - strip.clientWidth;
  }, [color, index, p.drop]);
  useEffect(() => {
    track("product");
    if (location.hash === "#embroidery") {
      const product = c.products.find((x) => x.id === id)!;
      const placement = position(product, c.rules)[0];
      if (placement) {
        let text = "";
        try {
          text = sessionStorage.getItem("design-" + id) || "";
          sessionStorage.removeItem("design-" + id);
        } catch {}
        history.replaceState(null, "", location.pathname + location.search);
        requestAnimationFrame(() => {
          edit({
            text: validText(text) ? text : "",
            placement,
            thread: c.rules.threads[0],
            confirmed: false,
          });
          set((o) => ({ ...o, view: stitchView(placement) }));
          document
            .querySelector(".customToggle")
            ?.scrollIntoView({ block: "center" });
        });
      }
    }
    void api({ action: "recent", id }).catch(() => {});
  }, [id, c]);
  function change(col = color, sz = size, j = index) {
    if (custom && col !== color) j = stitchView(custom.placement);
    if (col !== color) {
      const variants = p.variants.filter((x) => x.color === col);
      if (variants.length === 1) sz = variants[0].size;
      else if (!variants.some((x) => x.size === sz)) sz = "";
    }
    const url = new URL(location.href),
      choice = p.variants.find((x) => x.color === col && x.size === sz);
    url.searchParams.set("color", slug(col));
    url.searchParams.set(
      "view",
      accessory || p.drop ? String(j) : names[j]?.toLowerCase() || String(j),
    );
    if (sz) url.searchParams.set("size", sz);
    else url.searchParams.delete("size");
    if (choice) url.searchParams.set("variant", choice.sku);
    else url.searchParams.delete("variant");
    history.replaceState(null, "", url);
    if (col !== color || sz !== size) {
      edit((old) => (old ? { ...old, confirmed: false } : old));
      setQuantity(1);
    }
    set({ color: col, size: sz, view: j });
    warn("");
  }
  function move(delta: number) {
    if (shots.length < 2) return;
    change(color, size, (index + delta + shots.length) % shots.length);
  }
  async function add() {
    if (busy || adding) return;
    if (cartFull) {
      open("bag");
      return;
    }
    if (!size) {
      warn("Select a size to continue.");
      sizeRef.current?.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
          ? "instant"
          : "smooth",
      });
      sizeRef.current
        ?.querySelector<HTMLButtonElement>(".sizes button:not(.sold)")
        ?.focus({ preventScroll: true });
      return;
    }
    if (custom && (!validText(custom.text) || !custom.confirmed)) {
      const valid = validText(custom.text);
      warn(
        valid
          ? "Confirm your embroidery before adding to cart."
          : "Enter your embroidery text.",
      );
      document
        .querySelector<HTMLElement>(
          valid ? ".thread input[type=checkbox]" : ".thread input[type=text]",
        )
        ?.focus();
      return;
    }
    if (!selected || !remaining) return;
    setAdding(true);
    try {
      const ok = await update({
        action: "add",
        item: { sku: selected.sku, qty, custom },
      });
      if (ok) {
        setQuantity(1);
        warn("");
        open("bag");
      }
    } finally {
      setAdding(false);
    }
  }
  const img = (
    <LetterPhoto
      id={p.id}
      shot={shot}
      detail={index === detailIndex}
      priority
      custom={
        custom &&
        index === stitchView(custom.placement) &&
        validText(custom.text)
          ? custom
          : undefined
      }
    />
  );
  return (
    <>
      <div className="pdp">
        <div className={p.drop ? "gallery dropGallery" : "gallery"}>
          <div
            className="photobox"
            onTouchStart={(e) => (start.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              const dx = e.changedTouches[0].clientX - start.current;
              if (Math.abs(dx) > 45) move(dx > 0 ? -1 : 1);
            }}
          >
            <button
              className="zoombtn"
              aria-label={"Zoom image · " + (shot.title || shot.alt)}
              onClick={() => show("zoom")}
            >
              {img}
              <ZoomIn />
            </button>
            {shots.length > 1 && (
              <>
                <button aria-label="Previous image" onClick={() => move(-1)}>
                  <ChevronLeft />
                </button>
                <button aria-label="Next image" onClick={() => move(1)}>
                  <ChevronRight />
                </button>
                <small>
                  {index + 1} / {shots.length}
                </small>
              </>
            )}
          </div>
          {shots.length > 1 && (
            <div className="thumbs" ref={thumbStrip}>
              {shots.map((x, i) => (
                <button
                  key={i}
                  aria-pressed={i === index}
                  aria-label={x.title || names[i]}
                  onClick={() => change(color, size, i)}
                >
                  <img
                    className={i === detailIndex ? "detail" : ""}
                    style={
                      i === detailIndex && detailFocus
                        ? {
                            transformOrigin: "center",
                            transform: framePhoto(detailFocus, detailScale),
                          }
                        : undefined
                    }
                    loading={p.drop ? "lazy" : undefined}
                    src={previewSource(x.src, "thumb")}
                    title={x.title}
                    alt=""
                  />
                  <span>{names[i] || "View " + (i + 1)}</span>
                </button>
              ))}
            </div>
          )}
          {shot.description && (
            <p className="viewCaption" aria-live="polite">
              <strong>{names[index]}</strong> {shot.description}
            </p>
          )}
          {credit && <small>{credit}</small>}
        </div>
        <div className="buy">
          <div className="row between">
            <a
              className="overline"
              href={
                motor ? makeUrl : accessory ? collection : resolve(theme).team
              }
            >
              {motor
                ? theme.make + " / " + theme.series
                : accessory
                  ? theme.make + " / " + collectionLabel
                  : theme.team + " / No. " + theme.competitor.number}
            </a>
            <Favorite p={p} />
          </div>
          <h1>{p.name}</h1>
          <div className="offerPrice" aria-live="polite">
            {!selected && available.some((x) => x.priceCents !== v.priceCents)
              ? "From "
              : ""}
            <Price v={v} />
          </div>
          <p className="buyIntro">{p.intro}</p>
          {(!p.drop || color !== "As shown" || p.colors.length > 1) && (
            <div className="choice row between">
              <b>Color · {color}</b>
              <Swatches p={p} color={color} pick={(x) => change(x, size, 0)} />
            </div>
          )}
          <p>
            {[
              p.fit ? p.fit + " fit" : format || p.drop?.kind,
              p.drop && p.material === "Not specified" ? "" : p.material,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {vs.length > 1 && (
            <div ref={sizeRef}>
              <div className="row between mb-2">
                <b>Size {selected?.size}</b>
                {hasGuide && (
                  <button
                    className="under row gap-2"
                    onClick={() => {
                      show("size");
                      track("guide");
                    }}
                  >
                    <Ruler size={17} /> Size guide
                  </button>
                )}
              </div>
              <div className="sizes">
                {vs.map((x) => (
                  <button
                    className={!x.stock ? "sold" : ""}
                    key={x.sku}
                    aria-pressed={size === x.size}
                    aria-label={x.size + (!x.stock ? ", unavailable" : "")}
                    title={
                      x.size +
                      " · " +
                      (x.stock ? m(x.priceCents) : "Unavailable")
                    }
                    onClick={() => change(color, x.size)}
                  >
                    {x.size}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="stock" aria-live="polite">
            {size ? (
              selected && stock ? (
                (p.unverified && !p.offerConfirmed
                  ? "Available to order · "
                  : "In stock · ") + selected.sku
              ) : (
                <span className="error">
                  {color} {size} is unavailable.{" "}
                  {p.variants
                    .filter((x) => x.size === size && x.stock)
                    .map((x) => (
                      <button
                        key={x.sku}
                        onClick={() => change(x.color)}
                        className="under"
                      >
                        Try {x.color} {size}
                      </button>
                    ))}{" "}
                  {vs.length > 1 && "Choose another size."}
                </span>
              )
            ) : unavailable ? (
              <span className="error">{color} is currently unavailable.</span>
            ) : (
              "Choose a size to see availability."
            )}
          </div>
          {choices.length > 0 && (
            <>
              <button
                id="embroidery"
                aria-expanded={!!custom}
                className="customToggle row between"
                onClick={() => {
                  if (!custom) change(color, size, stitchView(choices[0]));
                  warn("");
                  edit(
                    custom
                      ? undefined
                      : {
                          text: "",
                          placement: choices[0],
                          thread:
                            color.startsWith("Pink") &&
                            c.rules.threads.includes("Black")
                              ? "Black"
                              : c.rules.threads[0],
                          confirmed: false,
                        },
                  );
                }}
              >
                {custom ? "Remove embroidery" : "Personalize with embroidery"}{" "}
                <span>
                  {custom ? "−" : "+"}
                  {m(s.embroidery)}
                </span>
              </button>
              {custom && (
                <>
                  <Thread
                    p={p}
                    color={color}
                    placements={choices}
                    custom={custom}
                    set={(x) => {
                      edit(x);
                      warn("");
                      if (index !== stitchView(x.placement))
                        change(color, size, stitchView(x.placement));
                    }}
                  />
                  <p>
                    {m(v.priceCents)} + {m(s.embroidery)} embroidery = {m(cost)}{" "}
                    per item
                  </p>
                </>
              )}
            </>
          )}
          {hint && (
            <p role="alert" className="error">
              {hint}
            </p>
          )}
          <div className="purchase">
            <button
              className="btn full"
              disabled={busy || adding || (unavailable && !cartFull)}
              aria-busy={adding}
              onClick={add}
            >
              <ShoppingBag size={19} />
              {adding
                ? "Adding…"
                : cartFull
                  ? "View cart"
                  : unavailable
                    ? "Unavailable"
                    : !size
                      ? "Choose size"
                      : "Add to cart · " + m(cost * qty)}
            </button>
            {remaining > 0 && (
              <div
                className="purchaseQty"
                role="group"
                aria-label="Quantity to add"
              >
                <button
                  aria-label="Decrease quantity"
                  disabled={busy || qty <= 1}
                  onClick={() => setQuantity(qty - 1)}
                >
                  <Minus size={16} />
                </button>
                <output aria-label="Quantity">{qty}</output>
                <button
                  aria-label="Increase quantity"
                  disabled={busy || qty >= remaining}
                  onClick={() => setQuantity(qty + 1)}
                >
                  <Plus size={16} />
                </button>
              </div>
            )}
          </div>
          {inCart > 0 && (
            <div className="cartSelection" aria-live="polite">
              <span>
                <b>{inCart} in cart</b> · {color} · {size}
                {inCart > limit
                  ? " · Reduce quantity in cart"
                  : cartFull
                    ? " · Limit reached"
                    : ""}
              </span>
              <a className="under" href="/cart">
                View cart
              </a>
              {inCart <= limit && (
                <a className="under" href="/checkout">
                  Checkout
                </a>
              )}
            </div>
          )}
          {v.compareAtCents && (
            <small>
              Save {m(v.compareAtCents - v.priceCents)} on this piece.
            </small>
          )}
          <div className="delivery">
            <p>
              <Truck />
              <span>
                {s.standard && s.threshold
                  ? "Free US shipping on orders " + m(s.threshold) + "+"
                  : "Free standard US shipping"}
                <small>
                  Estimated delivery in{" "}
                  {shippingWindow(false, custom ? c.rules.days : 0)}.
                </small>
                <small>
                  <a href="/returns" className="under">
                    {custom
                      ? "Personalized item return policy"
                      : s.returnDays + "-day returns"}
                  </a>{" "}
                  {custom
                    ? "for defects or order errors only."
                    : "on standard items. Buyer pays return postage for fit or preference."}
                </small>
              </span>
            </p>
          </div>
          <details open>
            <summary>Design & construction</summary>
            {p.description.split(/\n+/).map((part, i) => (
              <p key={i}>{part}</p>
            ))}
            <ProductFacts
              c={c}
              p={p}
              cat={cat}
              theme={theme}
              color={color}
              size={size}
            />
            {sourced && (
              <p>
                Independent fan apparel. No manufacturer or team affiliation is
                implied.
                {motor && " This lifestyle jacket is for everyday wear."}
              </p>
            )}
          </details>
          <details>
            <summary>{hasGuide ? "Care & measurements" : "Care & fit"}</summary>
            <p>{p.care}</p>
            {hasGuide ? (
              <button className="under" onClick={() => show("size")}>
                View measurements
              </button>
            ) : vs.length > 1 ? (
              <p>
                Need measurements for your size?{" "}
                <a
                  className="under"
                  href={p.drop ? fitInquiryUrl(p, color, size) : "/contact"}
                >
                  Ask about fit
                </a>
              </p>
            ) : (
              <p>{[format, closure].filter(Boolean).join(" · ")}</p>
            )}
          </details>
          <details>
            <summary>Shipping & payment</summary>
            <p>{paymentsIntro}</p>
            <p>
              Allow {timeline.handling} business days for handling after
              payment.
              {choices.length > 0 &&
                " Embroidery adds " + c.rules.days + " business days."}{" "}
              After dispatch, standard US shipping takes{" "}
              {timeline.standard.join("–")} business days{" "}
              {s.standard && s.threshold
                ? "and costs " +
                  m(s.standard) +
                  " on orders below " +
                  m(s.threshold) +
                  " after discounts."
                : "and is free."}{" "}
              Express shipping takes {timeline.express.join("–")} business days
              and costs {m(s.express)}.
            </p>
            <div className="bagLinks">
              <a className="under" href="/shipping">
                Shipping details
              </a>
              <a className="under" href="/payments">
                Payment & cancellation
              </a>
              <a className="under" href="/contact">
                Ask about your order
              </a>
            </div>
          </details>
          <details>
            <summary>Returns & exchanges</summary>
            <p>
              Request a return or size exchange within {s.returnDays} days of
              delivery. Keep the item unworn and unwashed with tags and
              packaging. You cover return shipping for a change of mind or fit.
              There is no restocking fee.
            </p>
            {choices.length > 0 && (
              <p>
                Adding custom lettering makes this item ineligible for returns
                or exchanges for fit or preference. Factory embroidery is part
                of the standard design.
              </p>
            )}
            <p>
              We cover return shipping if your item is faulty, damaged or
              incorrect, including errors in our embroidery.
            </p>
            <a className="under" href="/returns">
              How to return an item
            </a>
          </details>
          <details>
            <summary>Reviews ({reviews.length})</summary>
            {reviews.length ? (
              reviews.map((t, i) => <p key={i}>{t}</p>)
            ) : (
              <p>
                No reviews yet. You can write one from your delivered order.
              </p>
            )}
          </details>
          <ProductTags c={c} p={p} theme={theme} cat={cat} />
        </div>
      </div>
      {modal && (
        <Modal
          title={modal === "size" ? "Size guide" : shot.alt}
          side={modal === "zoom" ? "zoom" : ""}
          close={() => show("")}
        >
          {modal === "size" ? (
            <Guide p={p} color={color} size={size} />
          ) : (
            <Magnifier>{img}</Magnifier>
          )}
        </Modal>
      )}
      <section className="section">
        {related.length > 0 && (
          <>
            <Title
              name={
                motor
                  ? p.drop
                    ? "More racing jackets"
                    : "More car racing jackets"
                  : accessory
                    ? cap
                      ? "More racing caps"
                      : teamShirt
                        ? "More team shirts"
                        : "More pit crew apparel"
                    : "More from " + theme.team
              }
              href={
                motor ? motorPath : accessory ? collection : resolve(theme).team
              }
            />
            <Grid
              products={
                sourced
                  ? related.slice(0, 4)
                  : [
                      ...related.slice(0, 3),
                      ...related.filter((x) => !x.fit).slice(-1),
                    ].filter((p, i, a) => a.indexOf(p) === i)
              }
            />
          </>
        )}
        <div className="chips">
          {motor ? (
            <a href={makeUrl}>{theme.make}</a>
          ) : accessory ? (
            <a href={collection}>{collectionLabel}</a>
          ) : (
            <>
              <a href={originalsPath}>{c.settings.brand} Originals</a>
              <a href={resolve(theme).team}>
                {theme.team} / {theme.competitor.name}
              </a>
              {Object.entries(originalsEdits).map(([key, [href, label]]) =>
                p.collections.includes(key) && routes(c)[href] ? (
                  <a key={href} href={href}>
                    {label}
                  </a>
                ) : null,
              )}
            </>
          )}
          {sourced && modelUrl !== link(p) && modelUrl !== makeUrl && (
            <a href={modelUrl}>
              {theme.make} {theme.model}
            </a>
          )}
          {seriesUrl !== (motor ? makeUrl : collection) && (
            <a href={seriesUrl}>{theme.series}</a>
          )}
        </div>
      </section>
      {pairings.length > 0 && (
        <section className="section">
          <Title
            name={
              motor
                ? "Racing caps & pit crew apparel"
                : "Pair with a racing jacket"
            }
            href={motor ? racingAccessoriesPath : motorPath}
          />
          <Grid products={pairings} />
        </section>
      )}
      <Saved recent except={id} />
    </>
  );
}
