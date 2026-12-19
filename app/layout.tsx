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
import { headers } from "next/headers";
import { contactProfile } from "../lib/policies";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const c = catalog(),
    s = await session();
  const contact = contactProfile(c.settings, (await headers()).get("host"));
  return (
    <html
      lang="en"
      style={{ "--red": c.settings.accent } as React.CSSProperties}
    >
      <head>
        {/* Keep this in the initial HTML even when page metadata is streamed. */}
        <meta
          name="google-site-verification"
          content="21UYVrInuwIMqZBtVzLdkcgTGWYsNRzLCvx4pgzAzcs"
        />
      </head>
      <body>
        <Frame c={c} initial={shopper(s, c)} contact={contact}>
          {children}
        </Frame>
      </body>
    </html>
  );
}
