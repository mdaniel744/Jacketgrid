import fs from "node:fs";
import { all, catalog, directory } from "../lib/db";
import { feed, merchantReady } from "../lib/seo";
const c = catalog(true),
  live = catalog();
for (const p of c.products) {
  const active = live.products.find((x) => x.id === p.id);
  if (active) p.variants = active.variants;
}
const ok = all<{ id: string }>("SELECT id FROM products WHERE length(source)>0")
  .map((x) => x.id)
  .filter((id) =>
    c.products
      .find((x) => x.id === id)
      ?.colors.every((color) => {
        const src = c.products.find((x) => x.id === id)!.media[color]?.[0]?.src;
        return src && fs.existsSync(directory + "/" + src.split("/").pop());
      }),
  );
const data = feed(
  c,
  process.env.ALLOW_FEED === "true" && merchantReady(live),
  ok,
);
fs.writeFileSync(directory + "/merchant.xml", data.xml);
fs.writeFileSync(
  directory + "/excluded.json",
  JSON.stringify(data.exclusions, null, 2),
);
console.log(
  Object.keys(data.exclusions).length,
  "excluded. Local export only.",
);
