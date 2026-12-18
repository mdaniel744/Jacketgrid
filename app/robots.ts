import { catalog } from "../lib/db";
import { indexable, absolute } from "../lib/seo";
export const dynamic = "force-dynamic";
export default function robots() {
  const c = catalog();
  return {
    rules: indexable(c)
      ? {
          userAgent: "*",
          allow: "/",
          disallow: [
            "/admin",
            "/api",
            "/account",
            "/checkout",
            "/cart",
            "/order/",
          ],
        }
      : { userAgent: "*", disallow: "/" },
    sitemap: absolute(c, "/sitemap.xml"),
  };
}
