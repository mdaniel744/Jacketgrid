import type { MetadataRoute } from "next";
import { catalog } from "../lib/db";
import { indexable, absolute } from "../lib/seo";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  const c = catalog();
  if (!indexable(c)) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: [
      { userAgent: "Googlebot", allow: "/" },
      { userAgent: "Googlebot-Image", allow: "/" },
      { userAgent: "Storebot-Google", allow: "/" },
      {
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
      },
    ],
    sitemap: absolute(c, "/sitemap.xml"),
  };
}
