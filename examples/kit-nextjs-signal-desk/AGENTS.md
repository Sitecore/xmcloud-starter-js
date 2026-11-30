<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Recording new conventions

When a task establishes a repeatable convention for this storefront, update this file in the same change. Record when the convention applies, which helper or workflow to reuse, and how to verify it. Put hands-on authoring steps in the [storefront README](README.md), tenant operations in the [SitecoreAI runbook](../../docs/sitecoreai-operations.md), and conventions shared by multiple starters in the [repository guidance](../../Agents.md). Link to the relevant guidance so the rule has a single source.

## Demo imagery

For new Signal & Desk demo imagery, keep a reference copy and its marketing metadata under [demo/asset-copies](demo/asset-copies/README.md). Use Content Hub DAM or the SitecoreAI Media Library for assets selected by authors. Reuse the documented DAM importer for photo batches and verify the asset IDs and metadata after import.

## Rebuilding the demo

Use [demo/SETUP.md](demo/SETUP.md) as the entry point for a new environment. Update it when adding a demo integration or changing the restore sequence. Record the seed data or script, tenant-specific configuration, and a verification step. For DAM imagery, seed English and Spanish descriptions and alt text, retain the localized titles in the manifest, and reuse the controlled tag vocabulary. Verify one image in both locales and check its linked tags before running a full seed against a new sandbox.

## Demo inventory

Keep [demo/stock-seed.json](demo/stock-seed.json) keyed by Content Hub `ProductNumber` when changing the product seed. Reuse the server-side inventory helper for availability and checkout. Verify that completed checkout deducts stock and restarting the process restores it.
