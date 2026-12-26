import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";

export const origin = "https://wizrktgdocaemfkzlkxp.supabase.co";
export const uuid = (s) =>
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
const hosts = ["jacketgrid.com", "www.jacketgrid.com"].flatMap((host) =>
  [host, "https://" + host].flatMap((url) => [url, url + "/"]),
);

export function client(key, request = fetch) {
  if (!/^[A-Za-z0-9._-]{40,2048}$/.test(key || ""))
    throw Error("Missing ECOM credential");
  async function send(path, options = {}, anonymous = false) {
    if (
      !path.startsWith("/rest/v1/") &&
      !path.startsWith("/storage/v1/object/")
    )
      throw Error("Invalid ECOM endpoint");
    const headers = new Headers(options.headers);
    if (!anonymous) {
      headers.set("apikey", key);
      if (!key.startsWith("sb_secret_"))
        headers.set("Authorization", "Bearer " + key);
    }
    return request(origin + path, {
      ...options,
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(40000),
    });
  }
  async function rest(table, params, method = "GET", data) {
    if (
      ![
        "stores",
        "store_members",
        "categories",
        "brands",
        "product_families",
        "products",
        "product_seo",
      ].includes(table)
    )
      throw Error("Invalid table");
    const r = await send(
      "/rest/v1/" + table + "?" + new URLSearchParams(params),
      {
        method,
        headers: {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: data === undefined ? undefined : JSON.stringify(data),
      },
    );
    if (!r.ok) {
      const { code } = await r.json().catch(() => ({}));
      throw Error(
        [
          table,
          method,
          r.status,
          /^[A-Z0-9_]+$/.test(code || "") ? code : "",
        ].join(" "),
      );
    }
    return r.json();
  }
  return { rest, send };
}
export async function target({ rest }, expected) {
  const stores = await rest("stores", {
    select:
      "id,name,domain,owner_user_id,google_content_language,google_feed_label,product_url_path,source_locale_has_prefix,google_merchant_id",
    or: "(" + hosts.map((h) => "domain.ilike." + h).join(",") + ")",
    limit: "2",
  });
  if (stores.length !== 1)
    throw Error(
      "Expected one store for jacketgrid.com. Found " + stores.length,
    );
  const s = stores[0];
  if (
    !uuid(s.id) ||
    (expected && s.id !== expected) ||
    !hosts.includes(s.domain?.toLowerCase()) ||
    !/^jacket\s*grid$/i.test(s.name?.trim()) ||
    !/^user_[a-zA-Z0-9]+$/.test(s.owner_user_id)
  )
    throw Error("JacketGrid identity mismatch. Check name, domain and owner.");
  const owners = await rest("store_members", {
    select: "store_id",
    store_id: "eq." + s.id,
    user_id: "eq." + s.owner_user_id,
    role: "eq.owner",
    removed_at: "is.null",
  });
  if (owners.length !== 1 || owners[0].store_id !== s.id)
    throw Error("Missing active owner membership");
  console.error(
    "JacketGrid",
    s.id,
    s.domain,
    "owner verified",
    s.google_content_language,
    s.google_feed_label,
    s.product_url_path,
    "prefix",
    s.source_locale_has_prefix,
    "merchant linked",
    !!s.google_merchant_id,
  );
  return s;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  void inspectStore();
}
async function inspectStore() {
  // Operator-only preflight. Only the approved shared ECOM value is used.
  const key = parseEnv(
    readFileSync("/etc/apex-relay.env", "utf8"),
  ).APEX_ECOM_SERVICE_ROLE_KEY;
  const api = client(key);
  const s = await target(api);
  for (const table of [
    "brands",
    "categories",
    "product_families",
    "products",
    "product_seo",
  ]) {
    const rows = await api.rest(table, {
      select: "store_id",
      store_id: "eq." + s.id,
      limit: "1",
    });
    console.log(table, rows.length ? "existing records" : "empty");
  }
}
