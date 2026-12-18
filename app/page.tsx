import { Home } from "./discover";
import { catalog } from "../lib/db";
import { absolute, indexable, businessSchema } from "../lib/seo";
export function generateMetadata() {
  const c = catalog(),
    s = c.settings;
  return {
    title: s.brand + " | Car Racing Jackets & Embroidered Caps",
    description:
      "Shop embroidered racing jackets by car make, from Ferrari and BMW to Subaru and Chevrolet. Find racing caps, pit crew shirts and custom lettering.",
    alternates: { canonical: s.domain },
    robots: { index: indexable(c), follow: indexable(c) },
    openGraph: {
      title: s.brand + " Racing Jackets",
      images: [absolute(c, s.heroImage)],
    },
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
