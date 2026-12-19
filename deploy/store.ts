import { seed } from "../scripts/seed";
import { catalog, doc, put, secret, tx } from "../lib/db";
import type { Settings } from "../lib/model";

// Only run in a dedicated build directory or the service's persistent state.
if (!process.env.TURN_DATA) throw Error("TURN_DATA is required");
const domain = "https://jacketgrid.com";
seed();
tx(() => {
  const settings = doc<Settings | null>("config", "store", null);
  if (!settings) throw Error("Missing store settings");
  if (settings.domain === domain) return;
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(settings.domain))
    throw Error("Refusing to change an existing public store domain");
  put("config", "store", { ...settings, domain });
});
secret();
const store = catalog();
if (store.settings.domain !== domain || !store.products.length)
  throw Error("Store initialization failed");
console.log(store.products.length, "public products at", domain);
