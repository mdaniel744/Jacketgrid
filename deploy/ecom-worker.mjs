// No SQLite access here. Inputs are catalog records, never customer data.
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { client, target } from "./ecom-target.mjs";
import { hash, plan, pending, tables, rowId, unique } from "./ecom-catalog.mjs";

const mode = process.argv[2];
const file = process.env.STATE_DIRECTORY + "/jacketgrid.json";
const api = client(
  readFileSync(process.env.CREDENTIALS_DIRECTORY + "/key", "utf8").trim(),
);
const pin = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
const store = await target(api, pin?.store);
const store_id = store.id;
if (
  store.google_content_language !== "en" ||
  store.google_feed_label !== "US" ||
  store.product_url_path !== "products" ||
  store.source_locale_has_prefix
)
  throw Error(
    "Storefront language, market or product URL settings do not match",
  );

async function read(t, select, pageSize = 200) {
  const rows = [],
    order = (t === "product_seo" ? "product_id" : "id") + ".asc";
  for (let offset = 0; ; offset += pageSize) {
    const page = await api.rest(t, {
      store_id: "eq." + store_id,
      select,
      order,
      offset: String(offset),
      limit: String(pageSize),
    });
    if (!Array.isArray(page) || page.some((r) => r.store_id !== store_id))
      throw Error("Unexpected tenant in " + t);
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  unique(rows, rowId);
  return rows;
}
async function catalogRows(rows) {
  return Object.fromEntries(
    await Promise.all(
      tables.map(async (t) => [
        t,
        await read(t, Object.keys(rows[t][0]).join(",")),
      ]),
    ),
  );
}

async function photo([object, src]) {
  const file = "/store-images/" + object;
  if (!object.startsWith(store_id + "/jacketgrid/") || object.includes(".."))
    throw Error("Incorrect media path");
  const settings = { signal: AbortSignal.timeout(30000), redirect: "error" };
  const response = await fetch("https://jacketgrid.com" + src, settings);
  if (!response.ok) throw Error("Photo source HTTP " + response.status);
  const data = Buffer.from(await response.arrayBuffer());
  if (
    data.length > 10485760 ||
    data.toString("ascii", 0, 4) !== "RIFF" ||
    data.toString("ascii", 8, 12) !== "WEBP"
  )
    throw Error("Expected a WebP");
  const uploaded = await api.send("/storage/v1/object" + file, {
    method: "POST",
    body: data,
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "max-age=31536000",
      "x-upsert": "false",
    },
  });
  await uploaded.body?.cancel();
  if (!uploaded.ok && ![400, 409].includes(uploaded.status))
    throw Error("Upload HTTP " + uploaded.status);
  const verify = await api.send("/storage/v1/object/public" + file, {}, true);
  if (!verify.ok || !data.equals(Buffer.from(await verify.arrayBuffer())))
    throw Error("Verification HTTP " + verify.status);
}
async function upload(sources) {
  const queue = sources.entries();
  let done = 0,
    failed = false;
  async function worker() {
    for (const entry of queue) {
      if (failed) return;
      for (let i = 0; ; i++) {
        try {
          await photo(entry);
          break;
        } catch (e) {
          if (i >= 2) {
            failed = true;
            throw Error("Image " + entry[1] + " failed: " + e.message);
          }
          await wait((i + 1) * 1200);
        }
      }
      if (++done % 100 === 0 || done === sources.size)
        console.log("Verified photos", done, "/", sources.size);
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
}

function save(state) {
  writeFileSync(file + ".tmp", JSON.stringify(state), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
async function insert(rows) {
  for (const t of tables) {
    const groups =
      t === "categories"
        ? [
            rows[t].filter((r) => !r.parent_id),
            rows[t].filter((r) => r.parent_id),
          ]
        : [rows[t]];
    for (const group of groups)
      for (let offset = 0; offset < group.length; offset += 75) {
        const batch = group.slice(offset, offset + 75);
        if (batch.some((r) => r.store_id !== store_id))
          throw Error("Tenant mismatch");
        const saved = await api.rest(
          t,
          { select: "store_id," + (t === "product_seo" ? "product_id" : "id") },
          "POST",
          batch,
        );
        if (
          saved.length !== batch.length ||
          saved.some(
            (r) =>
              r.store_id !== store_id ||
              !batch.some((b) => rowId(b) === rowId(r)),
          )
        )
          throw Error("Insert mismatch on " + t);
      }
    console.log("Created", t, rows[t].length);
  }
}

// A small timestamp and count probe avoids downloading the entire inventory
// every minute. Periodically reconcile even if a manual edit skipped updated_at.
async function revision(table) {
  const params = new URLSearchParams({
    store_id: "eq." + store_id,
    select: "id,updated_at",
    order: "updated_at.desc.nullslast,id.asc",
    limit: "1",
  });
  const response = await api.send("/rest/v1/" + table + "?" + params, {
    headers: { Prefer: "count=exact" },
  });
  if (!response.ok) throw Error("Unable to verify the catalog revision");
  const count = response.headers.get("content-range")?.split("/")[1];
  if (!count || !/^\d+$/.test(count)) throw Error("Missing catalog count");
  return { count: Number(count), row: (await response.json())[0] ?? null };
}
function revisions() {
  return Promise.all(["products", "product_families"].map(revision));
}
async function snapshot(force = false) {
  const cachePath = file + ".offers";
  const initial = await revisions();
  if (!force && existsSync(cachePath)) {
    const saved = JSON.parse(readFileSync(cachePath, "utf8"));
    if (
      saved.store === store_id &&
      saved.manifest === pin.manifest &&
      Date.now() - saved.at < 900000 &&
      isDeepStrictEqual(initial, saved.revision)
    ) {
      console.error("ECOM revision unchanged");
      return saved;
    }
  }
  const [products, families] = await Promise.all([
    read(
      "products",
      "store_id,id,sku,family_id,status,price,sale_price,currency,stock_quantity,slug",
      1000,
    ),
    read("product_families", "store_id,id,status", 1000),
  ]);
  if (
    products.length !== initial[0].count ||
    families.length !== initial[1].count ||
    !isDeepStrictEqual(initial, await revisions())
  )
    throw Error("Inventory changed during refresh. Retry.");
  const data = {
    store: store_id,
    products,
    families,
    manifest: pin.manifest,
    at: Date.now(),
    revision: initial,
  };
  writeFileSync(cachePath + ".tmp", JSON.stringify(data), { mode: 0o600 });
  renameSync(cachePath + ".tmp", cachePath);
  return data;
}

if (mode === "check-allocation" || mode === "confirm-allocation") {
  if (!pin?.verified || pin.store !== store_id || pin.allocation)
    throw Error("Allocation already completed or unverified store");
  const local = JSON.parse(readFileSync(0, "utf8"));
  const { rows } = plan(local, store_id);
  if (
    hash(JSON.stringify(rows.products.map((r) => r.id).sort())) !== pin.manifest
  )
    throw Error("Local catalog changed before allocation");
  const { allocationPlan, applyAllocation } =
    await import("./ecom-allocation.mjs");
  const seed = JSON.parse(
    readFileSync(new URL("./baseline.json", import.meta.url), "utf8"),
  );
  const data = await snapshot(true);
  const changes = allocationPlan(data, seed);
  console.log(
    "JacketGrid opening stock",
    data.products.length,
    "SKUs,",
    changes.reduce((n, x) => n + x.ids.length, 0),
    "updates,",
    data.products.filter((p) => p.sale_price !== null).length,
    "markdowns to remove",
  );
  if (mode === "confirm-allocation") {
    await target(api, store_id);
    if (!existsSync(file + ".before-allocation"))
      writeFileSync(file + ".before-allocation", JSON.stringify(data), {
        flag: "wx",
        mode: 0o600,
      });
    await applyAllocation(api, store_id, changes);
    const final = await snapshot(true);
    if (allocationPlan(final, seed).length)
      throw Error("Allocation not complete");
    save({ ...pin, allocation: true });
    console.log(
      "All 1341 confirmed, 5 per SKU before local reservations, no comparison prices",
    );
  }
} else if (mode === "refresh") {
  if (!pin?.verified || pin.store !== store_id)
    throw Error("Complete the verified import before scheduling refreshes");
  process.stdout.write(
    JSON.stringify({ ...(await snapshot()), allocation: pin.allocation }),
  );
} else if (["plan", "sync", "verify"].includes(mode)) {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const { rows, sources } = plan(input, store_id);
  const current = await catalogRows(rows);
  const additions = pending(rows, current, store_id);
  console.log(
    "Scope",
    rows.product_families.length,
    "families",
    rows.products.length,
    "SKUs",
    sources.size,
    "photos",
  );
  for (const t of tables)
    console.log(
      t,
      "existing",
      current[t].length,
      "missing",
      additions[t].length,
    );
  if (mode === "plan") process.exit(0);
  const ids = rows.products.map((r) => r.id).sort();
  const manifest = hash(JSON.stringify(ids));
  if (!pin && tables.some((t) => current[t].length))
    throw Error("First connection requires review of pre-existing rows");
  if (pin && pin.manifest !== manifest)
    throw Error("Catalog membership changed. Review before relinking.");
  const state = pin || { store: store_id, manifest };
  if (mode === "sync" && !state.verified) {
    if (store.google_merchant_id)
      throw Error("Review Merchant Center settings before import");
    if (!pin) save(state);
    if (!state.media) {
      await upload(sources);
      state.media = sources.size;
      save(state);
    }
    await target(api, store_id);
    await insert(additions);
  }
  const result =
    mode === "sync" && !state.verified ? await catalogRows(rows) : current;
  const missing = pending(rows, result, store_id);
  for (const t of tables) {
    if (missing[t].length)
      throw Error(
        "Missing " + t + " records. No existing records were overwritten.",
      );
    const map = unique(result[t], rowId);
    let differences = 0;
    for (const r of rows[t]) {
      const dbRow = map.get(rowId(r));
      for (const field of Object.keys(r))
        if (!isDeepStrictEqual(dbRow[field], r[field])) {
          if (!differences) console.log(t, "different field", field);
          differences++;
        }
    }
    console.log("Verified", t, rows[t].length, "differences", differences);
    if (differences && !state.verified)
      throw Error("Review initial " + t + " differences before activation.");
  }
  if (mode === "sync" && !state.verified) save({ ...state, verified: true });
  console.log(
    "Catalog verified. Total units",
    result.products.reduce((n, p) => n + p.stock_quantity, 0),
    "out of stock",
    result.products.filter((p) => !p.stock_quantity).length,
  );
} else throw Error("Unknown sync mode");
