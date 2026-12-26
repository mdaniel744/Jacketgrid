# JacketGrid catalog connection

The live store uses jacketgrid.com, English, USD, and /products/ links. The ECOM owner must keep the verified store name, domain and owner membership intact. The sync job never reads customer, order or payment records. Its credential is separate from the Next.js process. Keep the root-only key and private sync state out of the repository.

The initial import populates empty ECOM catalog tables for this store. Each color and size is a product grouped under its JacketGrid design. Existing published statuses and available quantities are copied as recorded. Imported theme and make labels describe designs. They do not certify a manufacturer, product license or stock count. Google publishing remains a separate decision.

## Commands on the production host

Run from a clean, verified checkout as the deployment operator.

- `bash deploy/ecom.sh plan` checks the target and counts rows without writing to ECOM.
- `bash deploy/ecom.sh sync` imports and verifies the initial catalog. It resumes an interrupted import. A completed import is pinned and refuses to recreate deleted SKUs or overwrite dashboard edits.
- `bash deploy/ecom.sh verify` compares the current records. Stock, price and editorial differences can be legitimate after activation.
- `bash deploy/ecom.sh enable` installs the refresh job for the currently deployed commit. Use this after deploying changes to the sync worker.
- `systemctl start jacketgrid-ecom.service` runs one refresh. Check `journalctl -u jacketgrid-ecom.service` and `systemctl status jacketgrid-ecom.timer` for results.
- `systemctl disable --now jacketgrid-ecom.timer` pauses polling and retains the last applied local offers.

## One-time inventory confirmation

Use `bash deploy/namecheap.sh update` for the existing HTTPS site. Run `bash deploy/ecom.sh check-allocation` on the verified host. The allocation checks the full pinned SKU set and refuses unexpected prices, quantities, statuses or ownership. Run `bash deploy/ecom.sh confirm-allocation` once to back up the ECOM catalog snapshot, set five units per original size and color, and replace the old comparison prices with the current selling prices. It preserves subsequent edits by recording completion. Run `bash deploy/ecom.sh enable` to install the matching refresh worker. Verify local reservations and stock before publishing offers.

## Editing existing products

Use ECOM for USD price, sale price, stock and publication status. Keep stable SKUs, family associations and the original size and color. Both the family and SKU must be active. Unavailable listings are hidden. An active listing with zero stock remains visible. The storefront keeps its local descriptions, images, embroidery, shipping rules, checkout and private orders. ECOM stock is the allocation before local sales since activation. The storefront deducts local order reservations and releases cancellations. Avoid subtracting these orders a second time in ECOM.

The timer checks every minute. It reads counts and modification timestamps before downloading changed offers and performs a full reconciliation at least every 15 minutes while healthy. Invalid or incomplete transfers leave the previous local snapshot in place. A change to the set of local SKUs requires an explicit catalog review. Back up both the persistent JacketGrid data and the private jacketgrid-sync state before migrations.
