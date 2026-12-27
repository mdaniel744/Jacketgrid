import { Home } from "./discover";
import { catalog } from "../lib/db";
import { absolute, indexable, businessSchema } from "../lib/seo";
export function generateMetadata() {
  const c = catalog(),
    s = c.settings;
  const title = s.brand + " | Racing, Varsity & Bomber Jackets";
  const description =
    "Shop embroidered racing jackets by team or car make, browse varsity jackets and bombers, and add custom lettering to selected styles at " +
    s.brand +
    ".";
  const images = [{ url: absolute(c, s.heroImage), alt: s.hero }];
  return {
    title,
    description,
    applicationName: s.brand,
    alternates: { canonical: absolute(c, "/") },
    robots: { index: indexable(c), follow: indexable(c) },
    openGraph: {
      title,
      description,
      siteName: s.brand,
      type: "website",
      url: absolute(c, "/"),
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
export default function Page() {
  const store = businessSchema(catalog());
  return (
    <>
      {store && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(store).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <Home />
    </>
  );
}
