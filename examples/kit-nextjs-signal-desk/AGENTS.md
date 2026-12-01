<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Recording new conventions

When a task establishes a repeatable convention for this storefront, update this file in the same change. Record when the convention applies, which helper or workflow to reuse, and how to verify it. Put hands-on authoring steps in the [storefront README](README.md), tenant operations in the [SitecoreAI runbook](../../docs/sitecoreai-operations.md), and conventions shared by multiple starters in the [repository guidance](../../Agents.md). Link to the relevant guidance so the rule has a single source.

## Demo imagery

For new Signal & Desk demo imagery, keep a reference copy and its marketing metadata under [demo/asset-copies](demo/asset-copies/README.md). Use Content Hub DAM or the SitecoreAI Media Library for assets selected by authors. Reuse the documented DAM importer for photo batches and verify the asset IDs and metadata after import.

Use the [product public link batch](demo/SETUP.md#create-public-product-previews) for approved catalog master images. Publish the existing Preview rendition and confirm it works without authentication before verifying Shop.

## Rebuilding the demo

Use [demo/SETUP.md](demo/SETUP.md) as the entry point for a new environment. Update it when adding a demo integration or changing the restore sequence. Record the seed data or script, tenant-specific configuration, and a verification step. For DAM imagery, seed English and Spanish descriptions and alt text, retain the localized titles in the manifest, and reuse the controlled tag vocabulary. Verify one image in both locales and check its linked tags before running a full seed against a new sandbox.

## Demo inventory

Keep [demo/stock-seed.json](demo/stock-seed.json) keyed by Content Hub `ProductNumber` when changing the product seed. Reuse the server-side inventory helper for availability and checkout. Verify that completed checkout deducts stock and restarting the process restores it.

Keep simulated USD prices in [demo/price-seed.json](demo/price-seed.json), keyed by the same SKU. When adding a seeded product, verify its price on Shop and on its detail page.

Store cart quantities by SKU and normalize older cart cookies on read. Verify that a DAM product can be added in either language and that simulated checkout deducts the same SKU's inventory.

Reuse the storefront quantity selector for product detail and cart forms. Product detail quantities start at one and account for units already in the cart. Cart quantities replace the current line count. Verify both forms against the same server-side stock and per-SKU limit.

## Commerce pages

Scope storefront element defaults to `.signal-desk-storefront` and apply button styles through storefront classes such as `.button` and `.header-icon`. Sitecore Page Builder injects toolbar buttons into the canvas document. Global button padding made their background icons appear twice. After changing base styles, select a component in Page Builder and verify in DevTools that storefront padding applies only to storefront buttons.

Register new Page Builder renderings in the site's Signal Desk category under Available Renderings and allow them in the intended placeholder settings. Keep the grouping checkbox enabled on the parent Available Renderings item. Verify that the category appears and that the rendering can be added in English and Spanish.

Use the collection-provisioned `Project/signal-desk` folders for custom rendering definitions, templates, and placeholder settings. Register the three root settings in the Signal & Desk Storefront Layout. Preserve item IDs when reorganizing presentation definitions so existing layouts and template references still resolve.

Use `readCatalogProduct` for server-side product details cached by SKU and locale. Set `CONTENT_HUB_PRODUCT_CACHE_SECONDS` on the rendering host to control revalidation. Keep availability and cart calculations outside this cache. Verify that repeat requests for the same SKU and locale reuse the cached lookup.

Use `getShopPage` to resolve up to 12 cards per request, with the same category filter for the first and subsequent requests. Keep search and sitemap queries lightweight. Connected products use public Content Hub master renditions. Verify pagination, category resets, and the reserved image slot for a product without a public rendition.

Reuse the shared Sitecore Product Details page and the common `/{locale}/shop/{sku}/{display-name-slug}` path builder. Content Hub owns product facts. Store editorial product and article selections on rendering datasource items so authors can change them in the Page Builder Content tab. Verify each card resolves its reference in both languages. Use `signal-desk-header`, `signal-desk-main`, and `signal-desk-footer` for the storefront roots. Verify the editor chrome and test component insertion in Page Builder. See the [Page Builder workflow](README.md#page-builder-demo-component-catalog).
