import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { spawn, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { setTimeout as pause } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { DatabaseSync } from "node:sqlite";
const port = Number(process.env.TEST_PORT || 4531),
  base = "http://127.0.0.1:" + port;
const temp = fs.mkdtempSync(path.join(tmpdir(), "turn-browser-")),
  env = {
    ...process.env,
    TURN_CATALOG_OFFLINE: "1",
    TURN_DATA: temp,
    NEXT_TELEMETRY_DISABLED: "1",
  };
execFileSync(
  process.execPath,
  ["node_modules/tsx/dist/cli.mjs", "scripts/seed.ts"],
  { env },
);
const db = new DatabaseSync(path.join(temp, "turn.sqlite")),
  password = randomUUID();
db.prepare("insert into customers values(?,?,?,'admin')").run(
  randomUUID(),
  "admin@example.test",
  bcrypt.hashSync(password, 10),
);
const cat = { products: db.prepare("select id, slug from products").all() };
const productIds = new Map(
  cat.products.map(({ id, slug }) => ["/products/" + slug, id]),
);
let server, browser, page;
async function start() {
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-p",
      String(port),
      "-H",
      "127.0.0.1",
    ],
    { stdio: "inherit", env, windowsHide: true },
  );
  for (let i = 0; i < 30; i++) {
    try {
      if ((await fetch(base)).ok) return;
    } catch {}
    await pause(400);
  }
  throw Error("Server did not start");
}
const goto = async (path) => {
  const res = await page.goto(base + path, { waitUntil: "load" });
  assert.equal(res.status(), 200, path);
  await pause(240);
};
const text = async (selector) => page.$eval(selector, (e) => e.innerText);
const click = async (selector) => {
  await page.waitForSelector(selector, { visible: true });
  await page.click(selector);
};
const fill = async (name, v) => page.type('[name="' + name + '"]', v);
const post = async (data) =>
  page.evaluate(async (b) => {
    let r = await fetch("/api/store", {
      method: "POST",
      headers: { "x-turn": "1", "content-type": "application/json" },
      body: JSON.stringify(b),
    });
    return [r.status, await r.json()];
  }, data);
const stop = async () => {
  if (server?.exitCode === null) {
    const end = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await end;
  }
};
try {
  await start();
  const faults = [];
  const executablePath =
    process.env.BROWSER_PATH ||
    [
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "/usr/bin/chromium",
      "/usr/bin/google-chrome",
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ].find((x) => fs.existsSync(x));
  browser = await puppeteer.launch({
    executablePath,
    headless: true,
    userDataDir: path.join(temp, "browser"),
    args: [
      "--disable-gpu",
      "--disable-crash-reporter",
      // A Windows compatibility relaunch detaches the running browser from Puppeteer.
      ...(/msedge\.exe$/i.test(executablePath ?? "")
        ? ["--edge-skip-compat-layer-relaunch"]
        : []),
    ],
  });
  page = await browser.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => {
    console.log("Page error", e.message);
    faults.push(e.message);
  });
  if (process.env.TEST_CAPTURES)
    fs.mkdirSync(process.env.TEST_CAPTURES, { recursive: true });
  const capture = async (name, fullPage = false) => {
    if (process.env.TEST_CAPTURES)
      await page.screenshot({
        path: path.join(process.env.TEST_CAPTURES, name + ".png"),
        fullPage,
      });
  };
  const checkStoreView = async (name, width) => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
      name,
    );
    assert.doesNotMatch(
      await text("main"),
      /demo (order|payment|tax)|simulated result|fictional details|sample profile/i,
    );
    assert.equal(
      await page.$(
        'select[name=scenario], input[autocomplete^="cc-"], input[name=cardNumber], input[name=cvv], input[name=wallet]',
      ),
      null,
    );
    await capture(name + width, true);
  };
  await page.setViewport({ width: 1280, height: 880 });
  await goto("/");
  await page.waitForSelector('button[aria-label="Pause slideshow"]');
  assert.match(await page.title(), /^JacketGrid /);
  assert.equal(
    await page.$eval('meta[property="og:site_name"]', (el) => el.content),
    "JacketGrid",
  );
  assert.equal(
    await page.$$eval(
      'a.logo[aria-label="JacketGrid"] img',
      (imgs) => imgs.filter((i) => i.naturalWidth > 0).length,
    ),
    2,
  );
  assert.doesNotMatch(await text("body"), /Turn 27/i);
  assert.equal(
    await page.$$eval(".campaignSegment", (items) => items.length),
    3,
  );
  assert.equal(await page.$$eval(".teamCampaign", (items) => items.length), 2);
  await page.waitForSelector(
    '.campaignSegment[aria-current][aria-label="Show McLaren Racing"]',
  );
  await click('button[aria-label="Pause slideshow"]');
  assert.match(await text(".raceHero h1"), /mclaren/i);
  assert.match(
    await page.$eval(".raceHero .raceLink", (a) => a.pathname),
    /mclaren/,
  );
  await click('button[aria-label="Next slide"]');
  assert.equal(
    await page.$eval(".raceHero .btn", (a) => a.pathname),
    "/motorsport/motorcycle",
  );
  await click('button[aria-label="Previous slide"]');
  await click('button[aria-label="Show Racing jackets"]');
  assert.match(await text(".raceHero h1"), /racing\s+jackets/i);
  await click(".raceOffer button");
  await page.waitForFunction(() =>
    document
      .querySelector(".raceOffer button")
      ?.textContent.includes("Code applied"),
  );
  assert.equal((await post({ action: "init" }))[1].cart.code, "GRID10");
  await page.$eval(".arrivalViewport", (el) =>
    el.scrollIntoView({ block: "center" }),
  );
  await page.mouse.move(1, 1);
  const railOffset = () =>
    page.$eval(".arrivalViewport", (el) => el.scrollLeft);
  const firstLeft = await railOffset();
  await page.waitForFunction(
    (start) =>
      Math.abs(document.querySelector(".arrivalViewport").scrollLeft - start) >
      12,
    {},
    firstLeft,
  );
  await click('[aria-label="Pause carousel"]');
  const stopped = await railOffset();
  await pause(250);
  assert.equal(await railOffset(), stopped);
  await click('[aria-label="Next product"]');
  await page.waitForFunction(
    (start) =>
      Math.abs(document.querySelector(".arrivalViewport").scrollLeft - start) >
      100,
    {},
    stopped,
  );
  await pause(450);
  await page.$eval(".arrivalViewport", (el) => {
    const rect = el.getBoundingClientRect();
    [...el.querySelectorAll(".plus")]
      .find(
        (b) =>
          b.getBoundingClientRect().left > rect.left &&
          b.getBoundingClientRect().right < rect.right,
      )
      .click();
  });
  await click(".arrivalViewport .quick button:enabled");
  await page.waitForSelector("dialog .totals");
  const discounted = (await post({ action: "init" }))[1];
  assert.equal(
    discounted.quote.discount,
    Math.round(discounted.quote.subtotal / 10),
  );
  await click("dialog button[title='Remove from bag']");
  await page.waitForSelector("dialog .totals", { hidden: true });
  assert.equal((await post({ action: "coupon", code: "" }))[0], 200);
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  await goto("/");
  await page.waitForSelector('[aria-label="Play slideshow"]');
  await page.waitForSelector('[aria-label="Play carousel"]');
  await click('[aria-label="Next slide"]');
  assert.match(await text(".raceHero h1"), /mclaren/i);
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "no-preference" },
  ]);
  console.log(
    "Hero rotation and controls, product rail, applied coupon, quick add and reduced motion OK",
  );
  const jacket = "/products/cadillac-style-racing-jacket?size=M";
  for (const width of [390, 1440]) {
    await page.setViewport({ width, height: 844 });
    await goto("/");
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      await document.fonts.ready;
    });
    await page.waitForSelector('.raceHero a[href="/motorsport/car-jackets"]', {
      visible: true,
    });
    await capture("home" + width);
    assert.match(await text(".raceHero h1"), /racing\s+jackets/i);
    const bmw = await page.$$eval(".makeTabs button", (buttons) =>
      buttons.findIndex((button) =>
        button.textContent.trim().startsWith("BMW"),
      ),
    );
    assert(bmw >= 0, "BMW is available in Shop by make");
    const makeButton = (await page.$$(".makeTabs button"))[bmw];
    await makeButton.evaluate((button) =>
      button.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: "instant",
      }),
    );
    await makeButton.click();
    await page.waitForFunction(
      (button) => button.getAttribute("aria-pressed") === "true",
      {},
      makeButton,
    );
    const selectedModels = await makeButton.evaluate((button) =>
      [...button.closest("section").querySelectorAll(".cardName")].map(
        (a) => a.pathname,
      ),
    );
    assert.equal(selectedModels.length, 4);
    assert(selectedModels.every((path) => path.startsWith("/products/bmw-")));
    assert(selectedModels.some((path) => productIds.get(path) === "RCJ-BMW"));
    assert(
      selectedModels.some((path) => productIds.get(path) === "RCJ-D-V004"),
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await goto("/motorsport/car-jackets");
    assert.equal(await page.$$eval(".card", (a) => a.length), 16);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await capture("motor" + width);
    await goto(jacket);
    await capture("cad" + width);
    await click(".buy .under");
    await page.waitForSelector(".guide");
    assert.match(await text(".guide"), /86.4–91.4/);
    await click(".guide .under");
    assert.match(await text(".guide"), /34–36/);
    await page.keyboard.press("Escape");
    await pause(120);
    await click(".zoombtn");
    await page.waitForSelector(".zoomTools");
    await click(".zoomTools button:nth-child(2)");
    assert(await page.$(".enlarge[data-zoom=true]"));
    await page.keyboard.press("Escape");
    await pause(120);
    await click(".customToggle");
    await page.type(".threadField input", "Alex 27");
    await click(".thread input[type=checkbox]");
    await click(".fontItalic");
    assert.equal(
      await page.$eval(".thread input[type=checkbox]", (e) => e.checked),
      false,
    );
    assert.equal(
      await page.$eval(".zoombtn text", (e) => e.textContent),
      "Alex 27",
    );
    assert(!page.url().includes("Alex"));
    await page.$eval(".thread", (e) => e.scrollIntoView({ block: "center" }));
    await capture("stitch" + width);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await click(".designChoices button:nth-child(3)");
    await click('[aria-label="Gold thread"]');
    await click(".thread input[type=checkbox]");
    await click(".buy .swatches button:nth-child(2)");
    assert.equal(
      await page.$eval(".thread input[type=checkbox]", (e) => e.checked),
      false,
    );
    assert.match(
      await page.$eval(".zoombtn img", (e) => e.src),
      /cadillac-blue/,
    );
    if (width === 1440) {
      await click(".thread input[type=checkbox]");
      await click(".purchase button");
      await page.waitForSelector("dialog .totals");
      assert.match(await text("dialog .totals"), /204/);
      await goto("/cart");
      assert.match(
        await text(".bagItem"),
        /Alex 27.*Gold.*Left sleeve.*Italic/,
      );
      await click(".bagItem .under");
      await click(".fontSerif");
      await click(".thread input[type=checkbox]");
      await click(".bagItem .btn");
      await page.waitForSelector(".bagItem .thread", { hidden: true });
      assert.match(await text(".bagItem"), /Serif/);
      await click(".bagItem .under");
      await click(".bagItem .span .under");
      await page.waitForSelector(".bagItem .thread", { hidden: true });
      assert.match(await text(".totals"), /189/);
      await click(".bagItem button[aria-label^=Remove]");
      await page.waitForSelector(".bagItem", { hidden: true });
    }
  }
  console.log(
    "Jacket-first home, BMW selection, motor catalog and embroidery edits OK",
  );
  const listing = async (url, count) => {
    await goto(url);
    assert.match(
      await text(".listingbar"),
      new RegExp("\\b" + count + "\\s+designs", "i"),
      url,
    );
    const paths = await page.$$eval("main .cardName", (links) =>
      links.map((a) => a.pathname),
    );
    assert(paths.length && paths.every((path) => productIds.has(path)), url);
    return paths.map((path) => productIds.get(path));
  };
  const legacyUrl = "/collections/turn-27-originals?category=varsity";
  const redirect = await fetch(base + legacyUrl, { redirect: "manual" });
  assert.equal(redirect.status, 308);
  assert.equal(
    new URL(redirect.headers.get("location"), base).href,
    base + "/collections/jacketgrid-originals?category=varsity",
  );
  const originals = await listing("/collections/jacketgrid-originals", 42);
  assert(originals.every((id) => id.startsWith("T27-")));
  assert.deepEqual(
    (await listing("/jackets/hooded-varsity-jackets", 3)).sort(),
    ["T27-007", "T27-008", "T27-009"],
  );
  const caps = ["RCA-ALFACAP", "RCA-CAMCAP"];
  const crew = ["RCA-ALFASHIRT", "RCA-BMWSHIRT", "RCA-C1VEST", "RCA-CAMVEST"];
  assert.deepEqual(
    (await listing("/motorsport/racing-accessories", 35)).slice(0, 6).sort(),
    [...caps, ...crew].sort(),
  );
  assert.deepEqual(
    (await listing("/collections/pit-crew", 33)).slice(0, 4).sort(),
    crew,
  );
  assert.deepEqual(
    (await listing("/accessories", 14)).slice(0, 2).sort(),
    caps,
  );
  assert.deepEqual((await listing("/collections/racing-caps", 2)).sort(), caps);
  await click('button[aria-label="Quick add Alfa Romeo Style Racing Cap"]');
  await page.waitForSelector("dialog .totals");
  assert.match(await text("dialog .bagItem"), /adjustable/i);
  assert.match(await text("dialog .totals"), /\$47\.95/);
  await click('dialog .bagItem button[aria-label^="Remove"]');
  await click("dialog .bagUndo");
  await page.waitForSelector("dialog .bagItem");
  assert.match(await text("dialog .totals"), /\$47\.95/);
  await click('dialog .bagItem button[aria-label^="Remove"]');
  await page.waitForSelector(".bagItem", { hidden: true });
  await goto("/products/alfa-romeo-style-racing-cap");
  assert.match(await text(".buy"), /one size\s*·\s*adjustable strap/i);
  assert.match(await text(".buy .price"), /\$39\.95/);
  assert.match(await text(".stock"), /RCA-ALFACAP-ADJUSTABLE/);
  assert.equal(await page.$(".buy .sizes, .buy .customToggle"), null);
  assert.doesNotMatch(await text(".buy"), /No\.\s*0\b|size guide/i);
  assert.match(await text(".purchase"), /add to cart/i);
  await click(".thumbs button:nth-child(2)");
  assert.match(await page.$eval(".zoombtn img", (img) => img.alt), /detail/i);
  console.log(
    "Originals, legacy jackets, caps, crew apparel and one-size quick add OK",
  );
  const incoming = await listing("/collections/racing-arrivals", 144);
  assert(incoming.includes("RCJ-D-S002"));
  assert.equal(
    await page.$$eval("main .card .plus:enabled", (buttons) => buttons.length),
    incoming.length,
    "Every new arrival card offers quick add",
  );
  assert(
    (await listing("/collections/team-shirts", 29)).every((id) =>
      id.startsWith("RCA-D-T"),
    ),
  );
  assert.equal((await listing("/collections/leather-look", 42)).length, 12);
  const newPdp =
    "/products/" + cat.products.find((p) => p.id === "RCJ-D-S002").slug;
  const shirtPdp =
    "/products/" + cat.products.find((p) => p.id === "RCA-D-T008").slug;
  const jacketSku = "RCJ-D-S002-BLACK-ORANGE-M";
  const shirtSku = "RCA-D-T008-WHITE-L";
  for (const width of [390, 1440]) {
    await page.setViewport({ width, height: 880 });
    await goto(newPdp);
    assert.match(await text(".buy"), /McLaren.*F1/i);
    assert.equal((await text(".offerPrice")).trim(), "$72.78");
    assert.equal(await page.$(".customToggle"), null);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await click('.buy .sizes button[aria-label="M"]');
    await page.waitForSelector(".purchase .btn:enabled");
    assert.match(await text(".purchase .btn"), /add to cart.*\$72\.78/i);
    assert((await text(".stock")).includes(jacketSku));
    await click(".buy .under");
    await page.waitForSelector(".garmentGuide");
    assert.match(await text(".garmentGuide"), /120/);
    await click(".garmentGuide button");
    assert.match(await text(".garmentGuide"), /47\.2/);
    await page.keyboard.press("Escape");
    await pause(130);
  }
  console.log(
    "Racing arrivals, quick add, shirt collections and size conversion OK",
  );
  const pages = [
    "/about",
    "/contact",
    "/shipping",
    "/returns",
    "/payments",
    "/terms",
    "/privacy",
    "/faq",
    "/sizing",
    "/care",
  ];
  for (const width of [360, 1440]) {
    await page.setViewport({ width, height: 900 });
    for (const url of pages) {
      await goto(url);
      const info = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        count: document.querySelectorAll("h1").length,
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        robots: document.querySelector('meta[name="robots"]')?.content,
        description: document.querySelector('meta[name="description"]')
          ?.content,
        foot: [...document.querySelectorAll("footer a")].map((a) =>
          a.getAttribute("href"),
        ),
      }));
      assert.equal(info.width, width, url);
      assert.equal(info.count, 1, url);
      assert(
        info.description &&
          info.canonical.endsWith(url) &&
          info.robots.includes("noindex"),
      );
      assert(
        pages.every((x) => info.foot.includes(x)),
        url,
      );
      if (url === "/shipping") {
        for (const value of [
          "$8",
          "$125",
          "$19",
          "5–7 business days",
          "3–4 business days",
        ])
          assert((await text("main")).includes(value), value);
      }
      const main = await text("main");
      for (const part of ["main .businessBlock", "footer .businessBlock"]) {
        const details = await text(part);
        assert.match(details, /69 N Main St, Sheridan, WY 82801/);
        assert.match(details, /support@jacketgrid\.com/);
        assert.match(details, /\+1 \(979\) 353-2919/);
        assert.doesNotMatch(
          details,
          /preview only|example|555-0148|Eastern time/i,
        );
        assert(await page.$(part + ' a[href="mailto:support@jacketgrid.com"]'));
        assert(await page.$(part + ' a[href="tel:+19793532919"]'));
      }
      assert.doesNotMatch(
        await text("footer"),
        /Payment methods|How payment works|Checkout saves your preference/i,
      );
      const logos = await page.$$eval("footer .footerPayments img", (images) =>
        images.map((img) => ({
          name: img.alt,
          loaded: img.complete && img.naturalWidth > 0,
          width: img.clientWidth,
          y: img.offsetTop,
        })),
      );
      assert.deepEqual(
        logos.map((logo) => logo.name),
        ["Bank transfer"],
      );
      assert(
        logos.every(
          (logo) => logo.loaded && logo.width >= 40 && logo.y === logos[0].y,
        ),
      );
      if (url === "/contact" && process.env.TEST_CAPTURES)
        await (
          await page.$("footer")
        ).screenshot({
          path: path.join(process.env.TEST_CAPTURES, "footer" + width + ".png"),
        });
      if (url === "/returns") {
        assert.match(main, /Request a return or exchange/i);
        assert.match(main, /30 calendar days/);
        assert.match(main, /14 calendar days/);
        assert.match(main, /within 5 business days/);
        assert.match(main, /no restocking fee/);
        assert.match(main, /covers return postage/);
      }
      if (url === "/payments")
        for (const label of [/Awaiting payment/i, /bank transfer/i, /invoice/i])
          assert.match(main, label);
      assert.doesNotMatch(main, /SAMPLE PROFILE|turn27\.example|555-0127/i);
      if (process.env.TEST_CAPTURES && pages.indexOf(url) < 4)
        await page.screenshot({
          path: path.join(
            process.env.TEST_CAPTURES,
            url.substring(1) + width + ".png",
          ),
        });
    }
  }
  await goto("/returns");
  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded" }),
    click('main a[href^="/contact?topic=Return"]'),
  ]);
  await page.waitForSelector('#message select[name="topic"]');
  assert.equal(
    await page.$eval('#message select[name="topic"]', (e) => e.value),
    "Return or exchange",
  );
  await goto("/contact-us");
  assert(page.url().endsWith("/contact"));
  await fill("email", "test@example.test");
  await page.select("select[name=topic]", "Return or exchange");
  await fill("orderRef", "T27-SAMPLE");
  await fill("message", "I need a larger jacket size.");
  await click(".contactForm button");
  await page.waitForSelector(".contactSuccess");
  const inquiry = JSON.parse(
    db.prepare("SELECT data FROM documents WHERE kind='inquiry'").get().data,
  );
  assert.equal(inquiry.topic, "Return or exchange");
  assert.equal(inquiry.orderRef, "T27-SAMPLE");
  assert.equal(inquiry.status, "Open");
  console.log(
    "Customer pages, order help, fees, footer, aliases, contact inbox and mobile layouts OK",
  );
  const pdp =
    "/products/no-27-hooded-varsity-jacket?color=black&size=M&view=back&utm_source=test";
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewport({ width, height: 844 });
    for (const url of ["/", "/shop", pdp]) {
      await goto(url);
      const m = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        headings: document.querySelectorAll("h1").length,
        ms: Math.round(
          performance.getEntriesByType("navigation")[0].loadEventEnd,
        ),
        height: document.querySelector("h1").getBoundingClientRect().bottom,
        errors: [...document.images]
          .filter((i) => i.complete && !i.naturalWidth)
          .map((i) => i.src),
      }));
      console.log(width, url.split("?")[0], m.ms, "ms", m.width);
      assert.equal(m.width, width);
      assert.equal(m.headings, 1);
      assert(m.height < 844);
      assert.deepEqual(m.errors, []);
    }
  }
  assert.match(await text(".stock"), /T27-007-BLACK-M/);
  assert.match(await text(".buy .price"), /129/);
  assert.match(await page.$eval(".zoombtn img", (e) => e.src), /-black-1.webp/);
  assert.equal(await page.$eval(".zoombtn img", (e) => e.naturalWidth), 1440);
  assert.equal(await page.$eval(".thumbs img", (e) => e.naturalWidth), 224);
  await click(".buy .under");
  await page.waitForSelector("dialog[open]");
  await page.keyboard.press("Escape");
  await pause(120);
  assert.equal(await page.$("dialog[open]"), null);
  await click('.purchaseQty button[aria-label="Increase quantity"]');
  assert.equal((await text(".purchaseQty output")).trim(), "2");
  await click('.purchaseQty button[aria-label="Decrease quantity"]');
  assert.equal((await text(".purchaseQty output")).trim(), "1");
  await click(".customToggle");
  await page.type(".thread input[type=text]", "NIA");
  await click(".thread input[type=checkbox]");
  await click(".purchase button");
  await page.waitForSelector("dialog .totals");
  assert.match(await text("dialog .totals"), /144/);
  assert(!page.url().includes("NIA"));
  for (const variant of ["T27-007-BLACK-L", "T27-007-BLACK-M"]) {
    await page.select("dialog .bagVariant", variant);
    await page.waitForFunction(
      (sku) =>
        document.querySelector("dialog .bagVariant:enabled")?.value === sku,
      {},
      variant,
    );
    assert.match(await text("dialog .bagStitch"), /NIA/);
  }
  await click('dialog .bagItem button[aria-label="Increase quantity"]');
  await page.waitForFunction(() =>
    document.querySelector("dialog .totals")?.innerText.includes("$288"),
  );
  await click('dialog .bagItem button[aria-label="Decrease quantity"]');
  await page.waitForFunction(() =>
    document.querySelector("dialog .totals")?.innerText.includes("$144"),
  );
  await page.type(".inlineForm input", "GRID10");
  await click(".inlineForm button");
  await page.waitForFunction(
    () => document.querySelector(".inlineForm button")?.innerText === "Remove",
  );
  assert.match(await text("dialog .totals"), /139\.10/);
  await click(".inlineForm button");
  await page.waitForFunction(() =>
    document.querySelector("dialog .totals")?.innerText.includes("$144"),
  );
  console.log("Bag, quantity controls and embroidery OK");
  const sku = "T27-007-BLACK-M";
  const stock = (key = sku) =>
    db.prepare("SELECT stock FROM variants WHERE sku=?").get(key).stock;
  const inspectOrder = (id) =>
    db
      .prepare("SELECT status,snapshot,restocked FROM orders WHERE id=?")
      .get(id);
  const submit = "button[form=checkout]:enabled";
  const fillAddress = async (prefix, street) => {
    await fill(prefix + "name", "Test Fan");
    await fill(prefix + "street", street);
    await fill(prefix + "city", "Portland");
    await page.select('select[name="' + prefix + 'state"]', "OR");
    await fill(prefix + "zip", "97201");
  };
  const expectTotal = async (amount) =>
    page.waitForFunction(
      (value) =>
        document.querySelector("main .totals")?.innerText.includes(value),
      {},
      "$" + amount,
    );
  const checkout = async ({
    width,
    guest,
    method,
    label,
    amount,
    skus = [sku],
  }) => {
    await page.setViewport({ width, height: 844 });
    const available = skus.map(stock);
    await goto("/cart");
    assert.deepEqual(
      await page.$$eval("main .bagVariant", (options) =>
        options.map((o) => o.value).sort(),
      ),
      [...skus].sort(),
    );
    if (guest) assert.match(await text("main"), /NIA/);
    await checkStoreView("bag", width);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      click('main a[href="/checkout"]'),
    ]);
    await page.waitForSelector("#checkout input[name=email]");
    assert.deepEqual(
      await page.$$eval(".checkoutPolicies a", (links) =>
        links.map((a) => a.getAttribute("href")),
      ),
      ["/shipping", "/returns", "/payments", "/terms", "/privacy", "/contact"],
    );
    assert.match(await text(".checkoutReturns"), /30 days/);
    assert(await page.$(".checkoutSupport .business-checkout"));
    const email = guest ? "fan@example.test" : "sam@example.test";
    if (guest) await fill("email", email);
    else
      assert.equal(
        await page.$eval("#checkout input[name=email]", (input) => input.value),
        email,
      );
    await fill("phone", "5035550127");
    await fillAddress("shipping", "27 Sample St");
    if (guest) {
      await click("input[name=same]");
      await page.waitForSelector("input[name=billingstreet]", {
        visible: true,
      });
      await fillAddress("billing", "30 Sample St");
    }
    await checkStoreView("checkout", width);
    await click(submit);
    const express = "input[name=delivery][value=express]";
    await page.waitForSelector(express, { visible: true });
    assert.deepEqual(
      await page.$$eval("input[name=paymentMethod]", (options) =>
        options.map((input) =>
          [...input.closest("label").querySelectorAll(".checkoutLogos img")]
            .filter((image) => image.complete && image.naturalWidth > 0)
            .map((image) => image.getAttribute("src").split("/").pop()),
        ),
      ),
      [["bank-transfer.svg"]],
    );
    assert.deepEqual(
      await page.$$eval("input[name=paymentMethod]", (options) =>
        options.map((o) => o.value).sort(),
      ),
      ["bank_transfer"],
    );
    assert(await page.$eval("input[name=paymentMethod]", (el) => el.checked));
    assert.match(await text("#checkout"), /invoice/i);
    await click(express);
    await expectTotal(guest ? amount + 19 : amount);
    if (guest) {
      await click("input[name=delivery][value=standard]");
      await expectTotal(amount);
      await click("input[name=paymentMethod][value=bank_transfer]");
      await click(submit);
      await page.waitForSelector("#reviewDetails", { visible: true });
      assert.match(await text("#reviewDetails"), /bank transfer/i);
      await click(".reviewEditPayment");
    }
    await click("input[name=paymentMethod][value=" + method + "]");
    await checkStoreView("payment", width);
    await click(submit);
    await page.waitForSelector("#reviewDetails", { visible: true });
    assert.match(await text("#reviewDetails"), label);
    await expectTotal(amount);
    await checkStoreView("review", width);
    assert.deepEqual(
      skus.map(stock),
      available,
      "Review must not reserve stock",
    );
    await Promise.all([
      page.waitForNavigation({ waitUntil: "load" }),
      click(submit),
    ]);
    const url = new URL(page.url());
    assert.match(url.pathname, /^\/order\/JG-/);
    assert(url.searchParams.get("key"));
    const id = url.pathname.split("/").at(-1);
    await page.waitForSelector(".cancelReservation");
    await expectTotal(amount);
    assert.match(await text("main"), /Awaiting payment/i);
    assert.match(await text("main"), label);
    await checkStoreView("order", width);
    const row = inspectOrder(id);
    assert.equal(row.status, "Awaiting payment");
    const snapshot = JSON.parse(row.snapshot);
    assert.equal(snapshot.paymentMethod, method);
    assert.equal(snapshot.currency, "USD");
    assert.equal(snapshot.email, email);
    assert.equal(snapshot.address.street, "27 Sample St");
    assert.equal(
      snapshot.billing.street,
      guest ? "30 Sample St" : "27 Sample St",
    );
    assert.equal(snapshot.quote.total, Math.round(amount * 100));
    assert.equal(snapshot.quote.shipping, guest ? 0 : 1900);
    assert.deepEqual(
      snapshot.quote.lines.map((line) => line.sku).sort(),
      [...skus].sort(),
    );
    if (guest) assert.equal(snapshot.quote.lines[0].custom.text, "NIA");
    assert.deepEqual(
      skus.map(stock),
      available.map((value) => value - 1),
      "An unpaid order reserves its stock once",
    );
    assert.deepEqual((await post({ action: "init" }))[1].cart.items, []);
    return { url, id, available, quote: snapshot.quote };
  };
  const { url: order, id: guestId } = await checkout({
    width: 1440,
    guest: true,
    method: "bank_transfer",
    label: /bank transfer/i,
    amount: 144,
  });
  await stop();
  await start();
  await goto(order.pathname + order.search);
  assert.match(await text("main"), /NIA/);
  assert.match(await text("main"), /Awaiting payment/i);
  for (const query of ["", "?key=invalid"]) {
    const unauth = await fetch(base + order.pathname + query);
    assert(!(await unauth.text()).includes("fan@example.test"));
  }
  const deniedCancel = await fetch(base + "/api/store", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: base,
      "x-turn": "1",
    },
    body: JSON.stringify({
      action: "cancelOrder",
      id: guestId,
      key: "invalid",
    }),
  });
  assert.equal(deniedCancel.status, 403);
  assert.equal(inspectOrder(guestId).status, "Awaiting payment");
  const signed = await fetch(order);
  assert.equal(signed.status, 200);
  assert.match(await signed.text(), /Awaiting payment/);
  console.log(
    "Guest checkout, payment selection, stock, restart and signed tracking OK",
  );
  assert.equal((await fetch(base + "/api/export?type=orders")).status, 403);
  assert.equal((await post({ action: "admin", kind: "order" }))[0], 403);
  const reference = "TEST-TXN-001";
  assert.equal(
    (
      await post({
        action: "admin",
        kind: "confirmPayment",
        id: guestId,
        value: { reference },
      })
    )[0],
    403,
  );
  assert.equal(inspectOrder(guestId).status, "Awaiting payment");
  await goto("/admin");
  assert.match(await text("main"), /Sign in/i);
  await fill("email", "admin@example.test");
  await fill("password", password);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click("form button.btn"),
  ]);
  await page.waitForSelector(".metrics");
  const adminTab = async (tab) =>
    page.evaluate(
      (name) =>
        [...document.querySelectorAll(".admin .chips button")]
          .find((b) => b.textContent.trim() === name)
          .click(),
      tab,
    );
  assert.match(await text(".metrics"), /\$0\b/);
  assert.doesNotMatch(await text(".metrics"), /\$144/);
  await adminTab("Orders");
  await page.waitForSelector(".adminOrder");
  assert((await text(".adminOrder > summary")).includes(guestId));
  assert.match(await text(".adminOrder .orderState"), /Awaiting payment/i);
  await click(".adminOrder > summary");
  await click(".invoiceInfo details summary");
  await page.type(".invoiceInfo input", "Test seller");
  await page.type(".invoiceInfo textarea", "Test only. No transfer.");
  await page.waitForSelector(".invoiceInfo iframe");
  const draft = await page.$eval(".invoiceInfo a", (e) =>
    e.getAttribute("href"),
  );
  assert(
    draft.startsWith("mailto:") &&
      draft.includes(guestId) &&
      !draft.includes("Test"),
  );
  assert(
    (
      await page.$eval(".invoiceInfo textarea[readonly]", (e) => e.value)
    ).includes("Test only. No transfer."),
  );
  page.once("dialog", (d) => d.accept());
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click(".invoiceInfo > button"),
  ]);
  await page.waitForSelector(".adminOrder");
  assert.equal(inspectOrder(guestId).status, "Awaiting payment");
  assert.match(await text(".adminOrder > summary"), /Invoice emailed/);
  const invoiceView = await (await fetch(order)).text();
  assert.match(invoiceView, /We sent the invoice/);
  assert(!invoiceView.includes("Test only. No transfer."));
  await click(".adminOrder > summary");
  await page.type(
    ".adminOrder[open] .receivePayment input[name=reference]",
    reference,
  );
  page.once("dialog", (d) => d.accept());
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click(".adminOrder[open] .receivePayment button"),
  ]);
  await page.waitForSelector(
    '.adminOrder .orderState[data-state="Processing"]',
  );
  assert.equal(inspectOrder(guestId).status, "Processing");
  await click(".adminOrder > summary");
  assert((await text(".adminOrder[open]")).includes(reference));
  assert.equal(await page.$(".receivePayment"), null);
  await capture("paidOrder", true);
  await adminTab("Overview");
  await page.waitForSelector(".metrics");
  assert.match(await text(".metrics"), /\$144\b/);
  const customerView = await (await fetch(order)).text();
  assert.match(customerView, /Processing/);
  assert(
    !customerView.includes(reference),
    "Internal payment references stay private",
  );
  assert.equal(
    (
      await post({
        action: "cancelOrder",
        id: guestId,
        key: order.searchParams.get("key"),
      })
    )[0],
    400,
  );
  assert.equal(inspectOrder(guestId).status, "Processing");
  console.log("Admin-only payment receipt and revenue accounting OK");
  await adminTab("Catalog");
  await page.waitForSelector('input[aria-label="T27-001-RED-XS priceCents"]');
  await page.evaluate(() => {
    const set = (e, v) => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(e, v);
      e.dispatchEvent(new Event("input", { bubbles: true }));
    };
    set(
      document.querySelector('input[aria-label="T27-001-RED-XS priceCents"]'),
      "17400",
    );
    set(
      document.querySelector('input[aria-label="T27-001-RED-XS stock"]'),
      "12",
    );
    set(
      [...document.querySelectorAll("label")]
        .find((x) => x.textContent === "Reason for update")
        .querySelector("input"),
      "Browser test",
    );
  });
  page.once("dialog", (d) => d.accept());
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click(".admin .btn"),
  ]);
  await goto("/products/rosso-27-leather-racing-jacket?variant=T27-001-RED-XS");
  assert.match(await text(".buy .price"), /174/);
  console.log("Protected admin and price edit OK");
  await goto("/shop");
  await click(".listingbar button");
  await page.waitForSelector(".facets");
  await page.evaluate(() =>
    [...document.querySelectorAll(".facets label")]
      .find((x) => x.innerText.trim() === "Red")
      .click(),
  );
  await pause(160);
  assert.match(page.url(), /color=Red/);
  await page.keyboard.press("Escape");
  await pause(100);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click(".cardName"),
  ]);
  await page.goBack({ waitUntil: "load" });
  await pause(200);
  assert.match(page.url(), /color=Red/);
  console.log("Back navigation OK");
  await goto("/products/ember-27-tumbler");
  assert.match(await text(".purchase"), /add to cart/i);
  await click(".buy .favorite");
  await page.waitForSelector(".buy .favorite[aria-pressed=true]");
  await click(".purchase button");
  await page.waitForSelector("dialog .totals");
  assert.match(await text("dialog .totals"), /45/);
  await page.keyboard.press("Escape");
  await post({ action: "logout" });
  const guestCart = await post({
    action: "add",
    item: { sku: "T27-007-BLACK-M", qty: 1 },
  });
  assert.equal(guestCart[0], 200);
  assert.equal(
    (
      await post({
        action: "signup",
        email: "sam@example.test",
        password: randomUUID(),
      })
    )[1].quote.total,
    12900,
  );
  await goto("/account");
  assert.match(await text("main"), /sam@example.test/);
  assert.equal((await post({ action: "admin", kind: "order" }))[0], 403);
  const accountOrder = await checkout({
    width: 390,
    guest: false,
    method: "bank_transfer",
    label: /bank transfer/i,
    amount: 148,
  });
  await goto("/account");
  assert.match(await text("main"), /Awaiting payment/i);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click('main a[href^="' + accountOrder.url.pathname + '"]'),
  ]);
  await page.waitForSelector(".cancelReservation");
  page.once("dialog", (d) => d.accept());
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click(".cancelReservation"),
  ]);
  assert.match(await text("main"), /cancelled/i);
  assert.equal(await page.$(".cancelReservation"), null);
  assert.equal(inspectOrder(accountOrder.id).status, "Cancelled");
  assert.equal(inspectOrder(accountOrder.id).restocked, 1);
  assert.equal(stock(), accountOrder.available[0]);
  await goto("/account");
  assert.match(await text("main"), /cancelled/i);
  await page.setViewport({ width: 1440, height: 844 });
  console.log(
    "Mobile account checkout, express delivery, order history and cancellation OK",
  );
  await goto(newPdp);
  await click('.buy .sizes button[aria-label="M"]');
  await click(".purchase .btn:enabled");
  await page.waitForSelector("dialog .bagVariant");
  assert.equal(
    await page.$eval("dialog .bagVariant", (el) => el.value),
    jacketSku,
  );
  await page.setViewport({ width: 390, height: 844 });
  await goto(shirtPdp);
  await click('.buy .swatches button[aria-label="White"]');
  await click('.buy .sizes button[aria-label="L"]');
  assert((await text(".stock")).includes(shirtSku));
  assert.match(await text(".purchase .btn"), /add to cart.*\$50\.29/i);
  await click(".purchase .btn:enabled");
  await page.waitForSelector("dialog .totals");
  assert.match(await text("dialog .totals"), /\$123\.07/);
  const imported = [jacketSku, shirtSku];
  const racingOrder = await checkout({
    width: 390,
    guest: false,
    method: "bank_transfer",
    label: /bank transfer/i,
    amount: 142.07,
    skus: imported,
  });
  assert.equal(racingOrder.quote.subtotal, 12307);
  assert.match(await text(".checkoutLines"), /Black & Orange \/ M/i);
  assert.match(await text(".checkoutLines"), /White \/ L/i);
  page.once("dialog", (d) => d.accept());
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click(".cancelReservation"),
  ]);
  assert.equal(inspectOrder(racingOrder.id).status, "Cancelled");
  assert.deepEqual(imported.map(stock), racingOrder.available);
  console.log(
    "New racing jacket and white team polo checkout, total and restock OK",
  );
  await page.setViewport({ width: 1440, height: 844 });
  await goto("/search?q=rosso%20red%20leather%202XL&stock=in");
  assert.equal(
    await page.evaluate(() => document.querySelectorAll(".card").length),
    1,
  );
  assert.match(await text(".card"), /179/);
  await click(".tools button[aria-label=Search]");
  await page.waitForSelector("dialog input");
  await page.type("dialog input", "NV27");
  await page.keyboard.press("ArrowDown");
  await pause(100);
  assert(await page.$(".chosen"));
  await page.keyboard.press("Escape");
  await pause(100);
  await goto("/shop?q=xyzqqqzz");
  assert.match(await text("main"), /No matching designs/i);
  assert.equal((await fetch(base + "/products/missing-design")).status, 404);
  console.log("One-size, wishlist, signup merge, search and 404 OK");
  const amg = "/products/mercedes-benz-amg-style-racing-jacket";
  for (const width of [390, 1440]) {
    await page.setViewport({ width, height: 890 });
    await goto(amg + "?color=black");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.match(await text(".productFacts"), /Chest/);
    assert.match(await text(".tagLinks"), /Silver lettering/);
    assert.equal(
      await page.$eval(".zoombtn img", (x) => x.title),
      "Mercedes-Benz AMG Style Racing Jacket · Black · Front",
    );
    await click(".thumbs button:nth-child(2)");
    assert.match(await text(".viewCaption"), /three-pointed star/i);
    assert.match(await page.$eval(".zoombtn img", (x) => x.alt), /Back/);
    assert.match(
      await page.$eval(".zoombtn img", (x) => x.title),
      /Black · Back/,
    );
    if (process.env.TEST_CAPTURES) {
      await page.evaluate(async () => {
        await Promise.all(
          [...document.images].map((i) => {
            i.loading = "eager";
            return i.decode().catch(() => 0);
          }),
        );
      });
      await page.screenshot({
        path: path.join(process.env.TEST_CAPTURES, "amg" + width + ".png"),
        fullPage: true,
      });
    }
  }
  await Promise.all([
    page.waitForNavigation({ waitUntil: "load" }),
    click('.tagLinks button[name="tag"][value="Silver lettering"]'),
  ]);
  assert.match(await text(".intro h1"), /silver lettering/i);
  assert.match(await text(".products"), /Mercedes-Benz AMG/i);
  assert.match(await text("div.chips"), /Silver lettering/);
  await goto("/guides/choosing-a-racing-jacket#embroidery");
  assert.match(await text("#embroidery"), /12 characters/);
  await goto("/shop?page=2");
  assert(
    (await page.$eval('link[rel="canonical"]', (l) => l.href)).endsWith(
      "/shop?page=2",
    ),
  );
  await goto("/products/no-27-hooded-varsity-jacket?variant=T27-007-BLACK-M");
  assert.match(
    await page.$eval('meta[property="og:image"]', (el) => el.content),
    /black-0.webp/,
  );
  assert.match(
    await page.$eval('meta[name="twitter:image"]', (el) => el.content),
    /black-0.webp/,
  );
  console.log(
    "Gallery titles, captions, tag links, guide, social cards and pagination OK",
  );

  const checkedTitles = new Set(),
    checkedSnippets = new Set();
  const links = new Set([
    "/cart",
    "/account",
    "/checkout",
    "/admin",
    "/track",
    "/robots.txt",
    "/sitemap.xml",
    "/wishlist",
    "/recently-viewed",
    "/search?q=NV27",
  ]);
  for (const x of cat.products) links.add("/products/" + x.slug);
  for (const uri of ["/", "/shop", "/motorsport", "/teams", "/vehicles"]) {
    let html = await (await fetch(base + uri)).text();
    for (const m of html.matchAll(/href="(\/[^"?#]*)"/g))
      if (!m[1].startsWith("/_next/")) links.add(m[1]);
  }
  for (const v of links) {
    const r = await fetch(base + v);
    assert.equal(r.status, 200, v);
    const html = await r.text();
    if (v.startsWith("/products/")) {
      if (/^RC[JA]-D-/.test(productIds.get(v))) {
        assert.match(
          html,
          /class="purchase"><button\b[^>]*>.*?Choose size/i,
          v,
        );
        assert.doesNotMatch(html, /Ask about availability/i, v);
      }
      const single = ["RCA-ALFACAP", "RCA-CAMCAP"].includes(productIds.get(v));
      assert(
        html.includes(single ? '"@type":"Product"' : '"@type":"ProductGroup"'),
        v,
      );
      assert(html.includes('name="robots" content="noindex'));
      assert.equal((html.match(/<h1\b/g) || []).length, 1);
      assert(html.includes('rel="canonical"'));
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1],
        snippet = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
      assert(
        title &&
          snippet &&
          !checkedTitles.has(title) &&
          !checkedSnippets.has(snippet),
        v,
      );
      checkedTitles.add(title);
      checkedSnippets.add(snippet);
      assert(
        html.includes('property="og:image:alt"') &&
          html.includes('name="twitter:description"'),
        v,
      );
      assert(
        html.includes('aria-label="Product tags"') &&
          html.includes('class="viewCaption"'),
        v,
      );
      const data = [
        ...html.matchAll(
          /<script type="application\/ld\+json">(.+?)<\/script>/g,
        ),
      ].map((m) => JSON.parse(m[1]));
      const product = data.find(
        (item) => item["@type"] === (single ? "Product" : "ProductGroup"),
      );
      assert(
        product?.keywords?.length >= 5 &&
          product.image[0].caption &&
          product.image[0].name,
        v,
      );
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      assert.equal(canonical, product.url, v);
      assert(canonical.endsWith(v));
      assert.equal(
        data
          .find((item) => item["@type"] === "BreadcrumbList")
          ?.itemListElement.at(-1).item,
        canonical,
      );
    }
  }
  const photos = fs.readdirSync("public/photos");
  for (const file of photos) {
    const res = await fetch(base + "/photos/" + file);
    assert.equal(res.status, 200);
    const bytes = await res.arrayBuffer();
    if (!file.startsWith("T27-")) continue;
    const photo = await sharp(Buffer.from(bytes)).metadata();
    assert.equal(photo.format, "webp", file);
    assert.equal(photo.width, photo.height, file);
    assert(photo.width >= 1440, file);
    assert(photo.xmp?.includes("trainedAlgorithmicMedia"), file);
    for (const [size, width] of [
      ["card", 640],
      ["thumb", 224],
    ]) {
      const preview = await fetch(base + "/originals/" + size + "/" + file);
      assert.equal(preview.status, 200, file);
      const meta = await sharp(
        Buffer.from(await preview.arrayBuffer()),
      ).metadata();
      assert.equal(meta.width, width, file);
      assert.equal(meta.height, width, file);
    }
  }
  assert.deepEqual(faults, []);
  console.log(
    "PASS",
    links.size,
    "URLs, all",
    cat.products.length,
    "product pages and",
    photos.length,
    "photos",
  );
} catch (e) {
  console.error(e);
  if (page) {
    console.log(
      (
        await page.evaluate(() => document.body.innerText).catch(() => "")
      ).slice(-1100),
    );
  }
  process.exitCode = 1;
} finally {
  db.close();
  await browser?.close();
  await stop();
}
