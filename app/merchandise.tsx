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

const guide = (anchor: string) => guidePath + "#" + anchor;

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
  theme,
}: {
  c: Catalog;
  p: Product;
  cat: Category;
  color: string;
  theme: Theme;
}) {
  const { closure, pockets, sleeves } = garmentDetails(p, cat, color);
  const placements = position(p, c.rules);
  const sizes = Array.from(
    new Set(p.variants.filter((v) => v.color === color).map((v) => v.size)),
  );
  const other = c.products.filter(
    (x) =>
      x.id !== p.id &&
      x.category === p.category &&
      isMotor(x) === isMotor(p) &&
      isRacingAccessory(x) === isRacingAccessory(p),
  );
  const alternative =
    other.find((x) =>
      c.themes.some((t) => t.key === x.theme && t.make === theme.make),
    ) ||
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
  p,
  theme,
  cat,
}: {
  p: Product;
  theme: Theme;
  cat: Category;
}) {
  if (!p.tags?.length) return null;
  function target(tag: string) {
    const key = slug(tag);
    if (isMotor(p) && key === slug(theme.make)) return makePath(theme);
    if (key === slug(theme.series)) return resolve(theme).series;
    if (p.id.startsWith("T27-") && key === slug(theme.team))
      return resolve(theme).team;
    if (key === "custom-embroidery" && p.personalizable) return "/personalize";
    if (key === slug(cat.name)) return categoryUrl(cat);
    return "/shop?tag=" + encodeURIComponent(tag);
  }
  return (
    <nav className="tagLinks" aria-label="Product tags">
      <h2>Shop by detail</h2>
      <div>
        {p.tags.map((tag) => (
          <a key={tag} href={target(tag)}>
            {tag}
          </a>
        ))}
      </div>
    </nav>
  );
}

export function BuyingGuide({ c }: { c: Catalog }) {
  const { settings: s } = c;
  const product = (id: string) => c.products.find((p) => p.id === id);
  const compare = (id: string) => {
    const p = product(id);
    return p ? <a href={link(p)}>{p.name}</a> : null;
  };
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
          Compare the first measurement with body chest and the second with flat
          width in the product size guide. A flat width measures only one side.
          Check the shoulder seams and length before settling on a size.
        </p>
        <p>
          On the <a href={motorPath}>car racing jackets</a>, switching between
          inches and centimeters lets you compare the chart with your own tape.
          Select your size to see the price for that combination.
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
          Use the <a href="/personalize">embroidery preview</a> to check the
          spelling, placement and thread color together. You can enter up to 12
          characters. Custom lettering adds {money(s.embroidery, s)} per item
          and {c.rules.days} business days to preparation.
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
          accent color on the brim of a <a href={racingCapsPath}>racing cap</a>.
          Check the side and back photos for lettering and the adjustment style.
        </p>
        <p>
          A sleeveless vest leaves the graphics on a crew shirt visible. Compare
          collar height and how far the shoulder extends on the{" "}
          <a href={pitCrewPath}>crew shirts and vests</a>. Each item is sold
          separately.
        </p>
      </section>
    </article>
  );
}
