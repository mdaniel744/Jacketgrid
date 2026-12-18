# Turn 27

Turn 27 is a local US storefront for embroidered car racing jackets. Explore jackets by make or racing style, shop matching caps and pit crew clothing, or visit Turn 27 Originals for the previous collection. The standard seed contains **61 designs and 598 unique SKUs**.

| Collection | Designs | SKUs | What is included |
| --- | ---: | ---: | --- |
| [Racing jackets](http://127.0.0.1:4532/motorsport/car-jackets) | 13 | 120 | 10 car makes, 15 colorways and eight adult sizes from S to 5XL |
| [Racing gear](http://127.0.0.1:4532/motorsport/racing-accessories) | 6 | 34 | Two adjustable caps, two racing vests and two pit crew shirts |
| [Turn 27 Originals](http://127.0.0.1:4532/collections/turn-27-originals) | 42 | 444 | 18 jackets, 12 other garments and 12 accessories from six fictional teams |

**Private store with persistent orders.** The store reserves items in SQLite, records an unpaid order, and provides a private order page. Payment preferences are bank transfer, credit card and cryptocurrency. No payment provider, bank account, receiving wallet, automated email or carrier integration has been connected. Opening the checkout and reviewing an order will not reserve anything. **Place order** commits the reservation.

**Check inventory before launch.** Imported prices reflect supplier listings reviewed on 18 December 2026. The initial quantities are unverified, including five units per imported variant. Confirm supply, specifications, pricing, image rights and trademark permissions before public use.

## Open the store

On Windows, double-click **Start-Turn27.cmd** in the project folder. The launcher installs missing packages, runs the seed on each start and builds the storefront if the production build is missing. Wait for the server to report that it is ready, then open [Turn 27 on port 4532](http://127.0.0.1:4532/). Keep the console open while browsing. Press Ctrl+C in that window to stop the server. For a new installation, use Node.js 24 with npm and allow access to the npm registry during dependency installation.

| Page | Local link |
| --- | --- |
| Home | [Turn 27](http://127.0.0.1:4532/) |
| Shop | [All designs](http://127.0.0.1:4532/shop) |
| Racing caps | [Alfa Romeo and Camaro](http://127.0.0.1:4532/collections/racing-caps) |
| Pit crew | [Shirts and vests](http://127.0.0.1:4532/collections/pit-crew) |
| Accessories | [All hats and accessories](http://127.0.0.1:4532/accessories) |
| Personalization | [Cadillac jacket, medium](http://127.0.0.1:4532/products/cadillac-style-racing-jacket?size=M#embroidery) |
| Original jacket | [Black M, back view](http://127.0.0.1:4532/products/no-27-hooded-varsity-jacket?color=black&size=M&view=back) |
| Bag | [Shopping bag](http://127.0.0.1:4532/cart) |
| Checkout | [Guest checkout](http://127.0.0.1:4532/checkout) |
| Account | [Sign in or register](http://127.0.0.1:4532/account) |
| Admin | [Admin sign-in](http://127.0.0.1:4532/admin) |
| Customer care | [About us](http://127.0.0.1:4532/about) · [Contact us](http://127.0.0.1:4532/contact) |
| Orders | [Shipping](http://127.0.0.1:4532/shipping) · [Returns and refunds](http://127.0.0.1:4532/returns) · [Payments and cancellation](http://127.0.0.1:4532/payments) |
| Store policies | [Privacy and cookies](http://127.0.0.1:4532/privacy) · [Terms and conditions](http://127.0.0.1:4532/terms) |

To restart the store, open PowerShell in the folder containing `package.json` and run this command.

```powershell
.\Start-Turn27.cmd
```

For a newly extracted source package, open PowerShell in the folder containing `package.json`. To install, initialize, build and run the project manually, use the following commands.

```powershell
npm.cmd ci --include=dev
npm.cmd run seed
npm.cmd run build
npm.cmd start
```

The production build uses `.next-store` and listens on `127.0.0.1:4532`. Use `npm.cmd run dev` for development. Stop the server before rebuilding in the same folder. Admin catalog edits appear on refresh.

**Upgrading an existing copy.** Stop the store before replacing its files. Keep a secure backup of the complete data folder, including its key and any uploaded images. This version uses `.store` by default. To migrate an older installation, copy the stopped preview's entire `.runtime` directory to a new empty `.store` folder before seeding, or set `TURN_DATA` to your intended persistent folder. Avoid running older versions against the store database. Run the seed, build and start commands after updating. Existing catalog edits, stock, sessions and orders stay intact. Legacy simulated orders are read-only and excluded from revenue and settlement exports.

## Administrator access

In a second PowerShell window, open the project folder and run the following command once. Replace the example email with the administrator's address.

```powershell
npm.cmd run admin -- owner@example.test
```

Save the random password printed once in that terminal. Use this email and password at /admin. Use a separate email for a shopper. The command rejects existing users. The archive has no credentials, sessions, orders or live database.

- **Catalog and Stock** support price, compare-at, sale date, stock, content, SEO, image order and publication changes. Amounts are integer cents. Enter an adjustment reason and confirm. For another design, start from a template, replace artwork, edit the fields and use Advanced for new color, size, media and chart rows. Keep identifiers stable. Unverified catalog items stay excluded from live exports.
- **Merchandising and Navigation** edit the home hero, announcement, feature order, menu and product IDs. Use comma-separated lists. The racing homepage uses `edit,styles,racewear,personalize,originals`. The default menu uses `jackets,accessories,originals,personalize,sale`. Keep the offer token `{threshold}` in sync with Settings. Use a local photo from the upload tool for a new hero.
- **Teams & vehicles**, **Collections** and **Embroidery** use structured JSON editors with server validation. Uploaded still images are decoded and re-encoded as WebP. Keep authorization references private.
- **Orders** lists customer details, delivery and billing addresses, merchandise, embroidery and payment preferences. Search by order number and verify the full currency and amount externally before confirming receipt. Use only the external transaction reference. Never enter account credentials, payment card numbers, security codes or private keys. Each payment or refund reference must be unique.
- **Overview** summarizes recorded payments. Orders CSV includes amounts in cents, statuses and references. **Audit** lists inventory and administrative changes. Reviews require delivery and moderation. The customer care inbox stores contact messages.

## Orders and payment

1. Select a size, quantity and any embroidery. The drawer and shopping bag support editing each line, saving, removing and undoing a removal. The store combines matching configurations and checks the available stock across all designs for the same SKU.
2. Check out as a guest or sign in. Enter the US shipping and billing details, delivery method and a payment preference. Review items and the total before placing the order. Keep the resulting private link secure. It gives access to the order details and lets the holder cancel while unpaid.
3. Visit [Order tracking](http://127.0.0.1:4532/track) for recent orders in the current session, or use the private link on another device. Orders placed while signed in also appear under My account. No automatic order confirmation emails are sent.
4. Awaiting payment reserves stock until payment is confirmed or the order is cancelled. There is no automatic expiry. Monitor unpaid orders and cancel abandoned reservations to release stock. Cancellation releases inventory only once.
5. Confirming payment in Admin records an externally verified settlement and moves the order to Processing. To ship, enter the tracking number. Staff record delivery manually. A full refund must be completed externally before recording the refund reference in Admin. Only select restocking for items actually returned or never sent. The app does not move money, trigger shipments, issue refunds or handle partial refunds.

## Catalog and shipping checks

| Test | Expected |
| --- | --- |
| Filter racing jackets by Cadillac | One jacket with pink and royal blue color options |
| Personalize a medium Cadillac jacket | $189 + $15 = $204. Removing the personalization in the bag restores $189 |
| Open Racing caps | Two adjustable caps at $39.95 each |
| Open Pit crew | Two shirts from $129 and two vests from $169 |
| Search NV27, #27, Nia Vale or Avero S1 | Same seven Originals designs |
| Red leather 2XL | Rosso 27 at $179. Red M and Black 2XL are unavailable |
| No. 27 Black M, add embroidery and GRID10 | $129 + $15 = $144. Standard shipping is free |
| Polar Grid at $139 with GRID10 | $125.10 with free standard delivery |
| Oval Club tee at $39 | $47 with standard delivery |

On eligible product pages, enter up to 12 characters, select the thread, lettering, size and placement, and confirm the spelling. Changes require a new confirmation. The on-screen preview approximates the stitching. Verify a physical sample before production. The six imported caps, shirts and vests use the supplier's decoration only.

GRID10 applies per line to regular merchandise when enabled. Free standard shipping starts at $125 after discounts, excluding embroidery. Standard delivery below that costs $8 and express costs $19. Estimated shipping includes two handling days and three to five or one to two business days of transit respectively, counted after payment. Embroidery adds three working days once per order. Tax calculation is unconfigured. Review all amounts and active discounts before launch.

## Customer care and Merchant Center

Admin settings retain sample business information until the owner replaces and confirms it. The storefront hides unconfirmed details. Business information and policy text still need approval. Order support can record requests for delivered items. Review the current return window, exceptions and time zone with the final policies. Carrier labels and outbound mail are not connected.

In Merchant Center, match the final US shipping and returns settings to the public site. Use the canonical HTTPS /returns URL for returns, including guest access, mail instructions and personalized-item exceptions. When business verification and the production crawl settings are enabled, public information pages appear in the sitemap and the homepage OnlineStore markup points to that URL. Business profile verification is a manual owner attestation and does not mean that Google has approved the store.

[Google return policy setup](https://support.google.com/merchants/answer/14011730?hl=en) · [Checkout requirements](https://support.google.com/merchants/answer/9158778?hl=en) · [Return policy markup](https://developers.google.com/search/docs/appearance/structured-data/return-policy)

## Architecture and data

Next.js App Router, React, strict TypeScript and Tailwind. Server components handle route resolution, server data, metadata, private page authorization and structured data. Interactive components render initial HTML on the server and hydrate for shopping. Navigation uses ordinary links and shareable queries. SQLite is accessed through Node's synchronous driver with parameterized SQL and Drizzle table definitions and SQLite dialect for document reads. Transactions use BEGIN IMMEDIATE. The order snapshot, inventory movements, unique checkout attempt and cart reset commit together. Orders retain the original price and customization data.

- **migrations/002.sql** adds a payment and refund ledger with one entry of each type per order and unique external references.
- **migrations/001.sql** creates normalized products, variants, accounts, sessions, orders and an append-only event log. Typed JSON documents store taxonomy, configuration, carts, favorites, addresses, service records, coupons, reviews and refunds. Each database belongs on a single persistent writable volume.
- **scripts/seed.ts** checks the 42-design matrix in `data/catalog.json` and calls `scripts/editorial.ts` for the Originals copy. Use `npm.cmd run seed -- .\data\catalog.json` to give the seed command an explicit input path.
- **scripts/motorsport.ts** adds the 13 RCJ jacket designs. It stores price adjustments by size and measurements from the [supplier's adult chart](https://racecarjackets.shop/misc_images/Jacket-size-chart-2014.jpg). Jacket size guides support inches and centimeters.
- **scripts/racewear.ts** adds the six RCA designs and migrates the default storefront settings once. The two caps each have one adjustable variant. Each shirt and vest has eight adult sizes. The additional product lists in both scripts are snapshots of the [Race Car Jackets catalog](https://racecarjackets.shop/cat1.cfm). Reseeding does not fetch live prices or synchronize stock.
- **lib/shop.ts** groups products by make, department and collection. The same SKU can appear in multiple views. The original product links, team pages and jacket styles remain available.
- **.store** holds turn.sqlite, possible WAL files, a local signing key and uploaded files. Keep the key secure and back up the full directory with the server stopped. Losing the key invalidates tracking links. Environment settings can be supplied through PowerShell or .env.local. Keep SECURE_COOKIES off only for loopback HTTP. Use TLS and secure cookies for any hosted version.
- **lib/commerce.ts** contains pricing, stock logic, settlement recording and signed order access. **lib/seo.ts** holds ProductGroup generation and the Merchant Center export. **app/api/store** validates mutations and restricts admin access. No shopper-entered personalization goes to telemetry, query strings or third parties.

## Product SEO and shopping links

The catalog stores the original product name, slug and SKU alongside a focus keyphrase, search title, meta description, short introduction, full description and shopper tags. Open **Admin → Catalog** to edit the copy, preview the title with its store suffix and maintain the gallery. Each image entry has a view label, title, descriptive alt text and caption. A cropped detail can share a front photo while keeping its own label and caption.

The first run upgrades unchanged sample fields using the three copy files and the reviewed photo descriptions in `data/seo-*.json`. Subsequent starts keep saved product edits. The search box uses the tags and keyphrases. A product tag can link to a collection or open a live filtered result. Filter combinations stay outside the sitemap and each unfiltered results page has its own canonical URL.

- [Mercedes-Benz AMG jacket](http://127.0.0.1:4532/products/mercedes-benz-amg-style-racing-jacket?color=black) shows the gallery, comparison link, specifications and product tags.
- [Racing jacket buying guide](http://127.0.0.1:4532/guides/choosing-a-racing-jacket) connects size advice, embroidery, layers and accessories.
- Open Graph and Twitter cards select the requested color. Product structured data groups actual variants and represents single-option caps as individual products. The image sitemap and additional merchant images follow the store’s publication checks.
- The database contains sample measurements. Confirm the sleeve lengths of T27-022 Ivory and T27-023 Green, the adjustment on T27-033 and the closures and pocket details of T27-011, T27-012, T27-016 and T27-017 before using any of these designs for manufacturing.

## Photography and product review

- The racing homepage uses a generated campaign image in `public/circuit.webp`. It illustrates the collection. Verify the details of each jacket against the supplier images and a sample.
- `data/motor-photos.json` and `data/racewear-photos.json` record supplier image URLs. The storefront uses local WebP copies from `public/photos`. Some detail views enlarge an existing shot. The source listings describe independent reproductions. Manufacturer affiliation, resale permissions and permission to republish the photos remain unverified.
- `data/shot-list.csv` covers the 42 Originals. Their generated studio images and the original No. 27 varsity lifestyle images are concept art. Replace generated media with approved photography before publication. Check colors, construction, measurements, markings and embroidery positions against a physical sample.

## Checks and local export

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run e2e
npm.cmd run feed
```

Tests create independent temporary databases. Browser tests start their own server on port 4531 and use Edge on Windows. For another Chromium installation, set $env:BROWSER_PATH to the executable path. The tests exercise five viewport widths, pricing, search, stock, authentication, guest and account checkout, cancellation, manual payment recording, restart, admin updates, links, structured data and image responses. Local load timings are diagnostic measurements only.

The feed command writes .store/merchant.xml and .store/excluded.json without submitting anything. Expect zero published offers and 598 exclusions on the standard seed. The generated variant links preselect the SKU, while canonical addresses group variants by product. Private and filtered pages are excluded from indexing. An empty private sitemap and a disallow-all robots policy are intentional. Production requires an owner-verified business profile, an HTTPS domain, verification of published designs, ALLOW_INDEXING=true and separate ALLOW_FEED=true authorization for export. Review owner photos and references and supply genuine GTINs or MPNs where assigned. Check each intended market's required attributes. Validate a production sample in Merchant Center before enabling ingestion.

## Before public launch

- Confirm ownership, business identity, customer-facing contacts, domain and navigation. Replace fictional names and verify all licensing rights.
- Replace samples with real catalog records, reviewed photographs, fit charts, prices and inventory. Confirm actual bestseller and limited-edition claims.
- Review policies, applicable tax, delivery coverage, handling, holidays, returns, refunds and accessibility. Replace the flat tax setting with a suitable calculation service.
- Integrate real payments with verified webhooks and idempotent capture. Add transactional email, identity verification, password recovery, MFA for staff and operational throttling.
- Plan durable storage, encrypted backups, restore exercises, monitoring and retention. Revisit database and session architecture before horizontal scaling.
- Test the final URLs and redirects, inspect canonical and variant markup, validate the production sitemap, robots rules and feed exclusions, then make indexing a deliberate release decision.

## Implementation references

[Next.js installation](https://nextjs.org/docs/app/getting-started/installation) · [Next.js cookies](https://nextjs.org/docs/app/api-reference/functions/cookies) · [Tailwind for Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs) · [Google product variants](https://developers.google.com/search/docs/appearance/structured-data/product-variants) · [Google product data specification](https://support.google.com/merchants/answer/7052112?hl=en)
