import {
  type Catalog,
  guidePath,
  type Product,
  type Category,
  type Theme,
  slug,
  link,
  position,
  categoryUrl,
  isMotor,
  isRacingAccessory,
  makePath,
  motorPath,
  resolve,
  racingCapsPath,
  pitCrewPath,
  money,
} from "../lib/model";
import { shopPath } from "../lib/shop";

const guide = (anchor: string) => guidePath + "#" + anchor;

// Drop charts use chest circumference. The other charts already list
// flat width in column two, immediately after the body measurement.
function jacketDimensions(p: Product, color: string, size: string) {
  if (!p.variants.some((v) => v.color === color && v.size === size)) return;
  let width: number, length: number;
  if (p.drop) {
    const normalized = (s: string) =>
      s.replace(/^X{2,}L$/, (label) => label.length - 1 + "XL");
    const row = p.drop.measurements.find(
      (r) => normalized(r.size) === normalized(size),
    );
    if (!row) return;
    width = row.chest / 2;
    length = row.length;
  } else {
    const sizes = [...new Set(p.variants.map((v) => v.size))];
    if (sizes.length !== p.chart.length) return;
    const row = p.chart[sizes.indexOf(size)];
    if (!row) return;
    width = row[1];
    length = row[3];
  }
  if (![width, length].every((v) => Number.isFinite(v) && v > 0)) return;
  return { width, length };
}

function measurement(cm: number) {
  return `${Number((cm / 2.54).toFixed(1))} in (${Number(cm.toFixed(1))} cm)`;
}

export function garmentDetails(p: Product, cat: Category, color: string) {
  let closure = p.drop ? "" : cat.closure,
    pockets = p.pockets,
    sleeves = "";
  if (p.id.startsWith("T27-")) {
    if (["T27-011", "T27-012"].includes(p.id)) closure = "Button front";
    if (p.id === "T27-016") {
      closure = color === "Navy" ? "Button front" : "Zip front";
      pockets = color === "Navy" ? "Chest pocket" : "Front flap pockets";
    }
    if (p.id === "T27-017") pockets = "Front flap pockets";
    if (p.id === "T27-021") pockets = "Concealed front pockets";
    if (p.id === "T27-033") closure = "Gathered back";
    if (["T27-022", "T27-023"].includes(p.id))
      sleeves = ["Ivory", "Green"].includes(color) ? "Long" : "Short";
  }
  return { closure, pockets, sleeves };
}

export function ProductFacts({
  c,
  p,
  cat,
  color,
  size,
  theme,
}: {
  c: Catalog;
  p: Product;
  cat: Category;
  color: string;
  size?: string;
  theme: Theme;
}) {
  const { closure, pockets, sleeves } = garmentDetails(p, cat, color);
  const placements = position(p, c.rules);
  const sizes = Array.from(
    new Set(p.variants.filter((v) => v.color === color).map((v) => v.size)),
  );
  const chartSize = size || "M";
  const dimensions =
    cat.type === "jacket" && jacketDimensions(p, color, chartSize);
  const peers = c.products.filter(
    (x) =>
      x.category === p.category &&
      isMotor(x) === isMotor(p) &&
      isRacingAccessory(x) === isRacingAccessory(p),
  );
  const index = peers.findIndex((x) => x.id === p.id);
  const other = [...peers.slice(index + 1), ...peers.slice(0, index)];
  const themes = new Map(c.themes.map((t) => [t.key, t]));
  const alternative =
    other.find((x) => themes.get(x.theme)?.make === theme.make) ||
    other.find((x) => themes.get(x.theme)?.series === theme.series) ||
    other.find((x) => x.fit !== p.fit) ||
    other[0];
  const facts = [
    ["Color", p.drop && color === "As shown" ? "" : color],
    ["Material", p.drop && p.material === "Not specified" ? "" : p.material],
    ["Fit", p.fit],
    [
      p.category === "bag" || p.category === "tumbler"
        ? "Capacity"
        : p.category === "keyring"
          ? "Size"
          : "Style",
      p.format || p.drop?.kind,
    ],
    ["Closure", closure && !p.format?.includes(closure) ? closure : ""],
    ["Sleeves", sleeves],
    ["Details", pockets],
    ["Sizes", sizes.length > 1 ? sizes.join(", ") : ""],
    ["Embroidery", placements.join(", ")],
  ];
  const anchor =
    cat.type === "accessory" || isRacingAccessory(p)
      ? "racewear"
      : cat.type === "jacket"
        ? "fit"
        : "layers";
  return (
    <>
      <dl className="productFacts">
        {facts.map(([label, value]) =>
          value ? (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {dimensions && (
        <p>
          <strong>{size ? `Size ${chartSize}` : "Size M example"}</strong>
          {" · "}About {measurement(dimensions.width)} across the chest when
          laid flat and {measurement(dimensions.length)} long. Compare with a
          jacket you wear over the same layers.
        </p>
      )}
      {sleeves === "Long" && (
        <p>
          The {color.toLowerCase()} jersey has long sleeves.{" "}
          <a className="under" href="/contact">
            Ask for the sleeve length
          </a>{" "}
          in your size.
        </p>
      )}
      <div className="compareLinks">
        {alternative && (
          <a href={link(alternative)}>Compare with {alternative.name}</a>
        )}
        <a href={guide(anchor)}>
          {anchor === "racewear"
            ? "How to pair racewear and accessories"
            : anchor === "layers"
              ? "Choosing a layer for your jacket"
              : "How to compare jacket measurements"}
        </a>
        {placements.length > 0 && (
          <a href={guide("embroidery")}>
            Embroidery placement and thread colors
          </a>
        )}
      </div>
    </>
  );
}

export function ProductTags({
  c,
  p,
  theme,
  cat,
}: {
  c: Catalog;
  p: Product;
  theme: Theme;
  cat: Category;
}) {
  if (!p.tags?.length) return null;
  function target(tag: string) {
    const key = slug(tag);
    const series = slug(theme.series);
    if (key === series || key === series + "-style")
      return resolve(theme).series;
    if (isMotor(p) && key === slug(theme.make)) return makePath(theme);
    if (p.id.startsWith("T27-") && key === slug(theme.team))
      return resolve(theme).team;
    if (key === "custom-embroidery" && p.personalizable) return "/personalize";
    if (key === "jackets" && cat.type === "jacket") return "/jackets";
    if (key === "racing-jacket" && isMotor(p)) return motorPath;
    if (key === "racing-cap" && isRacingAccessory(p)) return racingCapsPath;
    if (key === "team-apparel" && p.drop && isRacingAccessory(p))
      return "/collections/team-shirts";
    if (key === "leather-look" && p.collections.includes("leather-look"))
      return "/collections/leather-look";
    if (key === slug(cat.name)) return categoryUrl(cat);
  }
  const links = new Set<string>();
  return (
    <section className="tagLinks" aria-label="Product tags">
      <h2>Shop by detail</h2>
      <form action="/shop" method="get">
        {p.tags.map((tag) => {
          const collection = target(tag);
          const path = collection && shopPath(c, collection);
          if (path && !links.has(path)) {
            links.add(path);
            return (
              <a key={tag} href={path}>
                {tag}
              </a>
            );
          }
          return (
            <button type="submit" key={tag} name="tag" value={tag}>
              {tag}
            </button>
          );
        })}
      </form>
    </section>
  );
}

export function BuyingGuide({ c }: { c: Catalog }) {
  const { settings: s } = c;
  const browse = (path: string) => shopPath(c, path);
  const product = (id: string) => c.products.find((p) => p.id === id);
  const compare = (id: string) => {
    const p = product(id);
    return p ? <a href={link(p)}>{p.name}</a> : null;
  };
  const examples = [
    "RCJ-D-S002",
    "RCJ-D-S010",
    "RCJ-D-S035",
    "T27-002",
    "T27-003",
  ].flatMap((id) => {
    const p = product(id);
    if (!p) return [];
    const dimensions = jacketDimensions(p, p.colors[0], "M");
    return dimensions ? [{ p, ...dimensions }] : [];
  });
  return (
    <article className="racingGuide">
      <header>
        <p>
          A jacket can look right on a hanger and still pull across your
          shoulders when you reach forward. Start with the layer you’ll wear
          underneath, then check where the cuffs and waistband sit.
        </p>
        <nav aria-label="Guide sections">
          {[
            ["fit", "Fit and size"],
            ["styles", "Racing styles"],
            ["layers", "Layers"],
            ["embroidery", "Embroidery"],
            ["racewear", "Caps and racewear"],
          ].map(([id, label]) => (
            <a key={id} href={"#" + id}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <section id="fit">
        <h2>Which racing jacket size fits?</h2>
        <p>
          Measure around the fullest part of your chest with the tape level.
          Then zip up a jacket that fits over your usual layers and lay it flat.
          Measure straight across from one underarm to the other.
        </p>
        <p>
          If the size guide lists body chest and flat width, compare each
          measurement with its own column. For a chart labeled garment
          measurements, double the flat width to compare it with the chest
          circumference. For example, 60 cm across the front is 120 cm around.
        </p>
        <p>
          On the <a href={browse(motorPath)}>car racing jackets</a>, switching
          between inches and centimeters lets you compare the chart with your
          own tape. Select your size to see the price for that combination.
        </p>
        {examples.length > 1 && (
          <table className="sizeExamples">
            <caption>Size M examples from the jacket size guides</caption>
            <thead>
              <tr>
                <th scope="col">Jacket</th>
                <th scope="col">Flat width</th>
                <th scope="col">Length</th>
              </tr>
            </thead>
            <tbody>
              {examples.map(({ p, width, length }) => (
                <tr key={p.id}>
                  <th scope="row">
                    <a href={link(p)}>{p.name}</a>
                  </th>
                  <td>{measurement(width)}</td>
                  <td>{measurement(length)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section id="styles">
        <h2>How do the racing styles differ?</h2>
        <p>
          For <a href={browse("/motorsport/formula-1")}>F1 jackets</a>, look at
          the shoulder panels and side stripes. If you wear your jacket open,
          check which graphics cross the zipper. On the{" "}
          <a href={browse("/motorsport/nascar")}>NASCAR jackets</a>, compare the
          size of the sponsor lettering on the chest with the artwork across the
          back.
        </p>
        <p>
          If you like a vintage look, compare the graphics on the{" "}
          <a href={browse("/jackets/vintage-team-jackets")}>
            retro team jackets
          </a>{" "}
          with the fabric on the{" "}
          <a href={browse("/jackets/vintage-racing-jackets")}>
            vintage Originals
          </a>
          . Look for the ribs in corduroy, the seams on denim and the way the
          collar sits on a canvas jacket.
        </p>
      </section>
      <section id="layers">
        <h2>What will you wear underneath?</h2>
        <p>
          For a tee or polo, check how the shoulder seam meets the top of your
          arm. If you usually wear a sweatshirt, take the same measurements with
          that layer on. Look at the collar as well as the chest. A second hood
          can bunch behind your neck.
        </p>
        {product("T27-002") && product("T27-003") && (
          <p>
            Compare the relaxed cut of the {compare("T27-002")} with the slim{" "}
            {compare("T27-003")}. The same size label can mean a different
            amount of space through the body.
          </p>
        )}
        <p>
          Check the <a href="/sizing">measurement guide</a> before choosing
          between two sizes. If a product has no chart,{" "}
          <a href="/contact">ask for the measurements</a> for the exact color
          and size.
        </p>
      </section>
      <section id="embroidery">
        <h2>Where should the lettering go?</h2>
        <p>
          Start with the front view. Pick a thread that contrasts with the
          fabric directly under the lettering. On a jacket with a large chest
          graphic, compare a sleeve placement if the product offers it. A short
          name usually leaves more space around an existing patch.
        </p>
        <p>
          Use the <a href={browse("/personalize")}>embroidery preview</a> to
          check the spelling, placement and thread color together. You can enter
          up to 12 characters. Custom lettering adds {money(s.embroidery, s)}{" "}
          per item and {c.rules.days} business days to preparation.
        </p>
        <p>
          Check every letter and the size before you confirm. For care, follow
          the garment label and{" "}
          <a href="/care">check how to protect the stitching</a>.
        </p>
      </section>
      <section id="racewear">
        <h2>Which accessories go with the jacket?</h2>
        <p>
          To repeat one detail from a jacket, look for the same crest or a small
          accent color on the brim of a{" "}
          <a href={browse(racingCapsPath)}>racing cap</a>. Check the side and
          back photos for lettering and the adjustment style.
        </p>
        <p>
          A sleeveless vest leaves the graphics on a crew shirt visible. Compare
          collar height and how far the shoulder extends on the{" "}
          <a href={browse(pitCrewPath)}>crew shirts and vests</a>. Each item is
          sold separately.
        </p>
        {product("RCA-BMWSHIRT") && product("RCJ-BMW") && (
          <p>
            The {compare("RCA-BMWSHIRT")} has white bands on the navy sleeves.
            For a different BMW color scheme, the {compare("RCJ-BMW")} pairs
            pink trim with black.
          </p>
        )}
      </section>
    </article>
  );
}
