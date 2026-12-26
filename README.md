# JacketGrid

JacketGrid is a local US storefront for embroidered car racing jackets. Explore jackets by make or racing style, shop matching caps and pit crew clothing, or visit JacketGrid Originals for the previous collection. The standard seed contains **205 designs and 1,341 unique SKUs**.

| Collection | Designs | SKUs | What is included |
| --- | ---: | ---: | --- |
| [Racing arrivals](http://127.0.0.1:4534/collections/racing-arrivals) | 144 | 743 | 115 jackets, 24 racing polos and five team T-shirts |
| [Earlier racing jackets](http://127.0.0.1:4534/motorsport/car-jackets) | 13 | 120 | 10 car makes, 15 colorways and eight adult sizes from S to 5XL |
| [Racing gear](http://127.0.0.1:4534/motorsport/racing-accessories) | 6 | 34 | Two adjustable caps, two racing vests and two pit crew shirts |
| [JacketGrid Originals](http://127.0.0.1:4534/collections/jacketgrid-originals) | 42 | 444 | 18 jackets, 12 other garments and 12 accessories from six fictional teams |

**Bank transfer only.** Placing an order reserves stock and creates one invoice task. The shopper receives a private status link on screen. No payment is collected online.

The connected production store uses [ECOM Store orders](deploy/ECOM.md) for manual invoicing and settlement. Use one invoicing workflow for each order to avoid duplicates. On a standalone installation, in **Admin → Orders**, filter by **Invoice to email**. Open **Prepare bank transfer invoice**, enter the approved beneficiary and receiving instructions, and review the invoice. Copy the text into your business email or print to PDF and attach it. The email draft contains the recipient and subject only. The bank instructions are never saved by the app. After sending from the store mailbox, use **Mark invoice emailed**. Record payment separately after verifying the transfer. Existing orders do not get new invoices.

**Inventory.** The owner confirmed five units per size and color, with existing reservations deducted once. The six sample comparison prices are removed while preserving checkout prices. Use ECOM for future quantity and price edits on linked stores. Approval of supply, product descriptions, photos and brand rights for feed submission remains separate.

## Racing arrivals

The December 18 import uses [Shaba Speed](https://www.shabaspeed.com/collections/best-selling) and [Paywithvisa vintage](https://paywithvisa.com/collections/vintage-f1-jackets) and [leather](https://paywithvisa.com/collections/leather-jackets) data in `data/sourcing/racing-apparel.json`. The 19 unrelated jackets stay outside the store. For 21 likely matches across stores, Shaba Speed supplies sizing and images, and the alternative stays in private source records. Check those matches before activation. Shirts have [their own collection](http://127.0.0.1:4534/collections/team-shirts). The five Mercedes shirts with black and white options each have separate front and back photos by color.

The preview uses the listed USD prices or converts the recorded EUR collection price at the [ECB reference rate](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-usd.en.html) for December 17, 2026 (1 EUR = 1.0711 USD). Confirm the selling price, supply, stock, specifications and authorization for each product. In Catalog, adjust stock and prices directly. A quantity of zero disables ordering for that option. Verification is separate from checkout. Replace the research note with an authorization reference before clearing the unverified checkbox for feeds. Save the changes with a reason. Repeated imports preserve edits, including archived products. The original samples keep their existing restrictions.

Images use a server-side list of permitted URLs. The first request caches a resized WebP in `.store/catalog-images`. If a download fails the browser can try the original URL. The Windows launcher warms the cache in the background and records results in .store/catalog-photos.log. After seeding, `npm run cache:photos` warms the main photos and `npm run cache:photos -- --all` downloads all gallery views. Run on a connected machine. With `TURN_CATALOG_OFFLINE=1`, only cached images are available.

## Open the store

On Windows, double-click **Start-JacketGrid.cmd** in the project folder. It checks [port 4534](http://127.0.0.1:4534/) first and uses [port 4535](http://127.0.0.1:4535/) if another process or an older build occupies the first port. The launcher reuses a matching build or starts the store, then opens the working address in your default browser. The selected URL and readiness check are saved in `JacketGrid-launch.log`. Keep the server window open while browsing. Press Ctrl+C in that window to stop the server.

The launcher installs missing packages, seeds the catalog and builds the storefront if needed. Set `TURN_OPEN_BROWSER=0` to skip opening a browser. For a new installation, use Node.js 24 with npm and allow access to the npm registry during dependency installation.

| Page | Local link |
| --- | --- |
| Home | [JacketGrid](http://127.0.0.1:4534/) |
| Shop | [All designs](http://127.0.0.1:4534/shop) |
| Racing caps | [Alfa Romeo and Camaro](http://127.0.0.1:4534/collections/racing-caps) |
| Pit crew | [Shirts and vests](http://127.0.0.1:4534/collections/pit-crew) |
| Accessories | [All hats and accessories](http://127.0.0.1:4534/accessories) |
| Personalization | [Cadillac jacket, medium](http://127.0.0.1:4534/products/cadillac-style-racing-jacket?size=M#embroidery) |
| Original jacket | [Black M, back view](http://127.0.0.1:4534/products/no-27-hooded-varsity-jacket?color=black&size=M&view=back) |
| Bag | [Shopping bag](http://127.0.0.1:4534/cart) |
| Checkout | [Guest checkout](http://127.0.0.1:4534/checkout) |
| Account | [Sign in or register](http://127.0.0.1:4534/account) |
| Admin | [Admin sign-in](http://127.0.0.1:4534/admin) |
| Customer care | [About us](http://127.0.0.1:4534/about) · [Contact us](http://127.0.0.1:4534/contact) |
| Orders | [Shipping](http://127.0.0.1:4534/shipping) · [Returns and refunds](http://127.0.0.1:4534/returns) · [Payments and cancellation](http://127.0.0.1:4534/payments) |
| Store policies | [Privacy and cookies](http://127.0.0.1:4534/privacy) · [Terms and conditions](http://127.0.0.1:4534/terms) |

To restart the store, open PowerShell in the folder containing `package.json` and run this command.

```powershell
.\Start-JacketGrid.cmd
```

For a newly extracted source package, open PowerShell in the folder containing `package.json`. To install, initialize, build and run the project manually, use the following commands.

```powershell
npm.cmd ci --include=dev
npm.cmd run seed
npm.cmd run build
npm.cmd start
```

The production build uses `.next-motion` and listens on `127.0.0.1:4534`. Use `npm.cmd run dev` for development. Stop the server before rebuilding in the same folder. Admin catalog edits appear on refresh.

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
- **Orders** lists customer details, delivery and billing addresses, merchandise, embroidery and invoice status. Search by order number and verify the full currency and amount externally before confirming receipt. Use only the external transaction reference. Never enter account credentials, payment card numbers, security codes or private keys. Each payment or refund reference must be unique.
- **Overview** summarizes recorded payments. Orders CSV includes amounts in cents, statuses and references. **Audit** lists inventory and administrative changes. Reviews require delivery and moderation. The customer care inbox stores contact messages.

## Orders and payment

1. Select a size, quantity and any embroidery. The drawer and shopping bag support editing each line, saving, removing and undoing a removal. The store combines matching configurations and checks the available stock across all designs for the same SKU.
2. Check out as a guest or sign in. Enter the US shipping and billing details, and delivery method. Payment is by bank transfer after the invoice arrives. Review items and the total before placing the order. Keep the resulting private link secure. It gives access to the order details and lets the holder cancel while unpaid.
3. Visit [Order tracking](http://127.0.0.1:4534/track) for recent orders in the current session, or use the private link on another device. Orders placed while signed in also appear under My account. No automatic order confirmation emails are sent.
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

JacketGrid publishes its Sheridan address, support email and phone on the storefront. In **Admin → Settings**, enter the legal business name and support hours with time zone, check all fields and confirm the profile to publish any changes. Until then, the store shows the contact details in `lib/policies.ts` and keeps draft edits private. Contact form inquiries go to the customer care inbox. Outbound mail and carrier labels are not connected.

Review the draft policies against your actual operations before publishing. The US defaults are $8 for standard shipping, free from $125 after discounts and before tax and custom lettering, and $19 for express. Handling takes two business days after confirmed payment. Transit takes 3–5 business days for standard and 1–2 for express. Custom lettering adds three business days per order.

For standard items, the draft allows return or exchange requests within 30 calendar days after delivery. The buyer covers postage for fit or preference changes. The store covers confirmed faults and order errors, including personalized pieces. Supply the return address on approval. Allow 14 calendar days to mail the item and issue approved refunds within five business days of receipt. The draft includes original delivery charges on full returns, with no restocking fee. Item-level support requests are available. The settlement record covers full-order refunds only. Arrange a process for partial refunds before accepting payment.

In Merchant Center, match the final US shipping and returns settings to the public site. Use the canonical HTTPS /returns URL for returns, including guest access, mail instructions and personalized-item exceptions. The public sitemap includes the returns page. Once the business profile and published designs are verified, the OnlineStore markup on the homepage and returns page lists that URL, the standard window, mail method and return fees. Business profile verification is a manual owner attestation and does not mean that Google has approved the store.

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

- [Mercedes-Benz AMG jacket](http://127.0.0.1:4534/products/mercedes-benz-amg-style-racing-jacket?color=black) shows the gallery, comparison link, specifications and product tags.
- [Racing jacket buying guide](http://127.0.0.1:4534/guides/choosing-a-racing-jacket) connects size advice, embroidery, layers and accessories.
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

### Public crawling and merchant feeds

The HTTPS storefront runs with `ALLOW_INDEXING=true`. Googlebot, Googlebot-Image and Storebot-Google can crawl the full site. Published products and their images appear in `/sitemap.xml`. Variant links preselect the SKU and use the design page as the canonical URL. Private and filtered pages retain their noindex metadata. Leave indexing disabled for previews to block crawlers and keep the sitemap empty.

The release checks the public robots rules, sitemap, page metadata and a product image. Run `node deploy/check-indexing.mjs --all` to check every product URL and image in the live sitemap.

The feed command writes .store/merchant.xml and .store/excluded.json without submitting anything. Expect zero published offers and 1,341 exclusions on the standard seed. Export requires an indexable store, an owner-verified business profile, verification of published designs and separate `ALLOW_FEED=true` authorization. Review owner photos and references and supply genuine GTINs or MPNs where assigned. Check each intended market's required attributes. Validate a production sample in Merchant Center before enabling ingestion.

## Before public launch

- Confirm ownership, business identity, customer-facing contacts, domain and navigation. Replace fictional names and verify all licensing rights.
- Replace samples with real catalog records, reviewed photographs, fit charts, prices and inventory. Confirm actual bestseller and limited-edition claims.
- Review policies, applicable tax, delivery coverage, handling, holidays, returns, refunds and accessibility. Replace the flat tax setting with a suitable calculation service.
- Integrate real payments with verified webhooks and idempotent capture. Add transactional email, identity verification, password recovery, MFA for staff and operational throttling.
- Plan durable storage, encrypted backups, restore exercises, monitoring and retention. Revisit database and session architecture before horizontal scaling.
- Test the final URLs and redirects, inspect canonical and variant markup, validate the production sitemap, robots rules and feed exclusions, then make indexing a deliberate release decision.

## Implementation references

[Next.js installation](https://nextjs.org/docs/app/getting-started/installation) · [Next.js cookies](https://nextjs.org/docs/app/api-reference/functions/cookies) · [Tailwind for Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs) · [Google product variants](https://developers.google.com/search/docs/appearance/structured-data/product-variants) · [Google product data specification](https://support.google.com/merchants/answer/7052112?hl=en)
