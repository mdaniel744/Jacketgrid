import "./globals.css";
import "./responsive.css";
import "./information.css";
import "./atelier.css";
import "./racing.css";
import "./merchandise.css";
import "./checkout.css";
import { catalog } from "../lib/db";
import { session } from "../lib/auth";
import { shopper } from "../lib/commerce";
import { Frame } from "./client";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const c = catalog(),
    s = await session();
  return (
    <html
      lang="en"
      style={{ "--red": c.settings.accent } as React.CSSProperties}
    >
      <body>
        <Frame c={c} initial={shopper(s, c)}>
          {children}
        </Frame>
      </body>
    </html>
  );
}
