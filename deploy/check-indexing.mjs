import assert from "node:assert/strict";

const site = "https://jacketgrid.com";
const origin = process.env.CHECK_ORIGIN || site;
assert(origin === site || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin));
const full = process.argv.includes("--all");

async function get(path, agent, type) {
  const response = await fetch(origin + path, {
    headers: { "User-Agent": agent },
    redirect: "manual",
    signal: AbortSignal.timeout(25000),
  });
  assert.equal(
    response.status,
    200,
    `${agent} ${path} HTTP ${response.status}`,
  );
  assert(response.headers.get("content-type")?.startsWith(type), path);
  assert.doesNotMatch(
    response.headers.get("x-robots-tag") || "",
    /noindex|noimageindex|none/i,
    path,
  );
  if (type === "image/") {
    assert((await response.arrayBuffer()).byteLength > 0, path);
    return;
  }
  return response.text();
}

const agents = ["Googlebot", "Googlebot-Image", "Storebot-Google"];
for (const agent of agents) {
  const robots = await get("/robots.txt", agent, "text/plain");
  const groups = robots.trim().split(/\r?\n\s*\r?\n/);
  assert(groups.includes("Sitemap: " + site + "/sitemap.xml"), robots);
  assert.deepEqual(
    groups.filter((group) => group.startsWith("User-Agent: " + agent + "\n")),
    ["User-Agent: " + agent + "\nAllow: /"],
  );
}
const xml = await get("/sitemap.xml", "Googlebot", "application/xml");
function paths(tag) {
  const urls = [...xml.matchAll(new RegExp(`<${tag}>([^<]+)</${tag}>`, "g"))];
  return [
    ...new Set(
      urls.map(([, url]) => {
        assert(url.startsWith(site + "/"), url);
        return url.slice(site.length);
      }),
    ),
  ];
}
const pages = paths("loc");
const products = pages.filter((p) => p.startsWith("/products/"));
const images = paths("image:loc");
assert(products.length && images.length, "Empty product or image sitemap");
assert(
  !pages.some((p) =>
    /^\/(cart|checkout|account|admin|order|track|search)(\/|$)/.test(p),
  ),
);
console.log(
  `Sitemap: ${products.length} products, ${images.length} distinct images.`,
);

async function checkPage(path, agent = "Googlebot") {
  const html = await get(path, agent, "text/html");
  const tags = html.match(/<meta name="(?:robots|googlebot)"[^>]*>/gi) || [];
  assert(
    tags.some((tag) => tag.includes('content="index, follow')),
    path,
  );
  assert.doesNotMatch(
    tags.join(" "),
    /noindex|nofollow|noimageindex|none/i,
    path,
  );
  const canonical = new URL(
    html.match(/<link rel="canonical" href="([^"]+)"/)?.[1],
  );
  assert.equal(canonical.href, site + path.split("?")[0], path);
  return html;
}
const home = await checkPage("/");
assert.doesNotMatch(home, /<a\b[^>]*href="\/products\/[^"]+\?color=/);
const shop = await checkPage("/shop");
assert.match(shop, /<a\b[^>]*href="\/products\/[^"?]+"/);
assert.doesNotMatch(shop, /<a\b[^>]*href="\/products\/[^"]+\?color=/);
for (const [legacy, destination] of [
  ["/collections/best-sellers", "/collections/originals-picks"],
  ["/collections/limited-editions", "/collections/trackside-layers"],
]) {
  if (!pages.includes(destination)) continue;
  assert(!pages.includes(legacy));
  assert(shop.includes('href="' + destination + '"'), destination);
  const response = await fetch(origin + legacy, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  await response.body?.cancel();
  assert.equal(response.status, 308, legacy);
  assert.equal(
    new URL(response.headers.get("location"), origin).pathname,
    destination,
  );
  await checkPage(destination);
}
const invalid = await fetch(origin + "/shop?page=9999", {
  redirect: "manual",
  signal: AbortSignal.timeout(15000),
});
await invalid.body?.cancel();
assert.equal(invalid.status, 404);
const sample =
  products.find((p) => p.includes("ferrari-racing-leather-look")) ||
  products[0];
const html = await checkPage(sample);
assert.doesNotMatch(html, /<a\b[^>]*href="\/shop\?tag=/);
const variant = html.match(
  /"url":"https:\/\/jacketgrid\.com(\/products\/[^"?]+\?variant=[^"]+)"/,
)?.[1];
if (variant) await checkPage(variant, "Storebot-Google");
const photo = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
assert(photo && images.includes(new URL(photo).pathname), sample);
await get(new URL(photo).pathname, "Googlebot-Image", "image/");
const cart = await get("/cart", "Googlebot", "text/html");
assert.match(cart, /<meta name="robots" content="noindex/);
console.log(
  "Google crawler rules, product metadata, image access and cart noindex verified.",
);

if (full) {
  // Keep the optional catalog audit gentle on the live server.
  const pending = [...products, ...images];
  const errors = [];
  async function worker() {
    while (pending.length) {
      const path = pending.shift();
      try {
        if (path.startsWith("/products/")) await checkPage(path);
        else await get(path, "Googlebot-Image", "image/");
      } catch (error) {
        errors.push([path, error.message.slice(0, 100)]);
      }
    }
  }
  await Promise.all([worker(), worker()]);
  console.log(
    `Checked ${products.length} product pages and ${images.length} images. Failures: ${errors.length}`,
  );
  assert.equal(errors.length, 0, JSON.stringify(errors.slice(0, 8)));
}
