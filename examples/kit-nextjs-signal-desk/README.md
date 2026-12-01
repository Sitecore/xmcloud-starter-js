# Signal & Desk

A bilingual workspace and AV demo storefront with one SitecoreAI site and a shared catalog for consumers and business buyers.

Use the [demo setup guide](demo/SETUP.md) to rebuild the storefront, restore SitecoreAI content, and seed and connect Content Hub DAM in a new environment.

## Run locally

From this directory, run `npm ci` and `npm run dev`. Visit `http://localhost:3000/en` or `http://localhost:3000/es`. The bundled content works without service credentials.

- Select **New York** on the home page to preview the regional promotion.
- Search for **USB-C** to find the Anchor dock. Its setup guide also appears when the Resources content is available from Sitecore. Try **headphones** in English or **auriculares** in Spanish.
- Add Relay Wireless Headphones and the Anchor USB-C Dock to the cart, review the total, and complete the simulation.
- With Auth0 configured, sign in as a consumer or business buyer to change the homepage promotion. The business account can submit a simulated quote.

Cart quantities live in a first-party cookie. Checkout and quote submission show a confirmation without taking payments, creating orders, or storing quote details.

## Demo stock

The [stock seed](demo/stock-seed.json) contains starting quantities for every SKU in the Content Hub catalog seed. Reach Relay from the Shop and complete a demo checkout to see its starting quantity of three decrease. Adding an item to the cart leaves stock available to other shoppers. Checkout checks the complete cart and deducts stock only when every line can be fulfilled. Restart the Node process to restore the starting quantities.

Each rendering process has its own inventory. Vercel instances can show different quantities or reset independently. The current storefront exposes stock for Relay and Anchor. The remaining SKUs are seeded for the planned Content Hub product-page integration.

## Connect Auth0

Create a Regular Web Application in the demo Auth0 tenant and enable English and Spanish in Universal Login. Add `<app origin>/auth/callback` to Allowed Callback URLs and the English and Spanish storefront home URLs to Allowed Logout URLs. Use the [demo account guide](demo/DEMO-ACCOUNTS.md) to create two consumers and two business buyers in the tenant database connection. Disable public sign-ups for the seeded demo.

Attach this Auth0 Post Login Action:

```js
exports.onExecutePostLogin = async (event, api) => {
  api.idToken.setCustomClaim(
    'https://signal-desk.example/roles',
    event.authorization?.roles ?? [],
  );
  const segment = event.user.app_metadata?.demo_segment;
  if (typeof segment === 'string') {
    api.idToken.setCustomClaim('https://signal-desk.example/demo_segment', segment);
  }
};
```

Use the Auth0 settings in [.env.remote.example](.env.remote.example). Save the client secret and a randomly generated 32-byte session secret in local environment configuration and the deployment's secret store. Use distinct browser profiles for the accounts when recording the CDP journeys.

## SitecoreAI authoring and serialization

The [structure module](../../authoring/items/signal-desk/SignalDesk.Structure.module.json) contains the reusable Storefront Page, Buying Guide, Resource Category, and Storefront Home templates. The repo's existing `sitecore.json` discovers the module.

From the repo root, validate with `dotnet sitecore ser validate -i SignalDesk.Structure`. After confirming the dedicated demo environment, preview the template push with `dotnet sitecore ser push -n <environment> -i SignalDesk.Structure --what-if`.

The demo tenant has a dedicated `signal-desk` site in the Signal Desk collection. The serialized content includes Home, Shop, Resources, For business, Search, Cart, and Product Details. The app reads page titles, summaries, SEO and image fields, article body copy, and homepage promotions for the market, roles, and [demo segments](demo/DEMO-ACCOUNTS.md). Public `/es` URLs request `es-ES` in Sitecore.

In Content Editor, add a **Resource Category** under **Home → Resources**, then add **Buying Guide** items under the category. Set the title, summary, body, image, and SEO fields, add the Spanish version, and publish the relevant items. The storefront discovers these items for the resource listing, article routes, search, and sitemap. An article URL uses the Sitecore category and article slugs, for example `/en/resources/desk-setup/one-cable-workspace`. Use the same slugs for the English and Spanish versions. Keep the Sitecore category item ID as the identifier if you use the category for personalization or analytics.

Set a category's **Image** field in each language to show artwork on its Resources card and category page. Use Media Library assets or select a DAM asset after the connector is configured.

Set `NEXT_PUBLIC_DEFAULT_SITE_NAME=signal-desk` and use the Live Context ID for `SITECORE_EDGE_CONTEXT_ID`. The [media module](../../authoring/items/signal-desk/SignalDesk.Media.module.json) carries the demo Media Library images. For authorable content, select an approved DAM asset that supplies an HTTPS URL in the Image field.

For local Page Builder, put the environment's Preview Context ID in `SITECORE_PREVIEW_CONTEXT_ID` and configure `SITECORE_EDITING_SECRET` from SitecoreAI Deploy. Run `npm run dev` and select **Local host** with the exact URL printed by Next.js. On **Home**, select **Storefront Hero** to edit the eyebrow, heading, summary, CTA text, and image on its datasource. On **Resources**, select **Resources Listing** or select a category card field to edit the underlying category. These renderings are available in the `signal-desk-main` placeholder. The Storefront Layout registers Main, Header, and Footer under **Layout → Placeholder Settings → Project → signal-desk**. Use **Preview** to follow links as a visitor.

For the DAM picker test, select the hero's Image field and choose an approved Content Hub asset. Content Hub remains the place to edit asset metadata, run approvals, and manage product records.

### Page Builder demo component catalog

Open **Shop**, **Search**, **Cart**, or **Product Details** under Home in Page Builder. Add components above or below the fixed storefront UI. Product Details shows a sample Relay product in the editor. Components on that page are shared across product URLs.

On Home, select **Featured Product** and open **Content**. Select or create a Featured Product content item and set **Product SKU** to a Content Hub value such as `SD-RELAY-01`. The homepage starts with Relay in both languages. The storefront matches the SKU to `ProductNumber` within the Signal & Desk catalog and uses the localized product label to build `/{locale}/shop/{sku}/{display-name-slug}`.

Select **Featured Article** and open **Content** to choose a Buying Guide under Resources. The homepage starts with **Set up a one-cable workspace**. The card follows the selected article's title, image, and URL in the current language.

Authors enter the SKU in the current template. A Marketplace custom field can provide a searchable Content Hub product selector and save the SKU and display name on the datasource item. [Page Builder custom fields](https://doc.sitecore.com/mp/en/developers/marketplace/page-builder-custom-fields.html)

Use the commerce placeholders or the main placeholder on Home, Resources, resource categories, articles, or For business to add these components.

| Component | What authors can build |
| --- | --- |
| **Promo Tile** | An image, headline, summary, and call to action for a product or service. |
| **Promo Grid** | A responsive multi-column display. Add Promo Tiles to its nested placeholder. |
| **Promo Carousel** | A swipeable row with navigation buttons. Add Promo Tiles to its nested placeholder. |
| **Article Section** | An article block with a heading, optional image, and rich text for paragraphs, lists, and links. |

In the datasource picker, choose a sample from **Data → Storefront Promos** or **Data → Article Sections**. The examples include desk gear, meeting-room services, a link to Resources, and a USB-C checklist, each with English and Spanish content.

The [demo content module](../../authoring/items/signal-desk/SignalDesk.DemoContent.module.json) captures the collection and its site subtree. Pull the structure and content modules with `dotnet sitecore ser pull -n <environment> -i 'SignalDesk.*'`. Commit the resulting YAML and verify a restore in a clean demo environment.

## Search, personalization, analytics, and AI visibility

- **Sitecore Search.** Configure a locale-aware content widget with the product and guide URLs. Supply its Search REST endpoint, widget ID, and server-side API key. The demo uses local matching if Search is unavailable. The current filters separate products from guides in the results.
- **Personalization.** The market selector previews a regional promotion for guests. The Auth0 role and segment claims drive signed-in promotions. Tenant-managed personalization and a component A/B/n test still need a Page Builder integration and Marketer MCP access.
- **Analytics and CDP.** Configure the public Edge context and enable demo analytics. Click the analytics opt-in button to send views and demo conversion events. The storefront passes an opaque Auth0-derived identifier for signed-in analytics. It sends no account email addresses or quote details.
- **Scrunch.** Set the public site origin to generate canonical URLs, language alternates, and a sitemap. Connect the corresponding Scrunch brand to the SitecoreAI tenant when the public hostname is available. A starter prompt is “What equipment do I need for a six-person hybrid meeting room?”
- **Send.** Configure a demo contact list and localized welcome automation in the demo tenant. Add the cart reminder after connecting Send's subscriber identity and cart tracking.

## Photography

The bundled WebP files were made from built-in ImageGen output using these prompts.

- **Workspace** — Photorealistic natural editorial ecommerce hero, 3:2 landscape, premium contemporary workspace and AV catalog. Rich walnut desktop, refined graphite over-ear headphones on a stand in the near foreground, ultrawide monitor with muted olive abstract wallpaper, compact keyboard, dark olive wall, large side window with late afternoon sunshine, gently dramatic shadows, realistic matte materials, restrained art direction for a high-end design retailer. Composition fills the entire image, no lettering, logos, or watermarks.
- **Relay** — Product mockup, one square photorealistic premium ecommerce product photograph of fictional graphite over-ear headphones with a slim padded headband, rounded rectangular ear cups and fine matte texture. Front three-quarter tabletop view, warm gray limestone plinth, light olive-gray seamless studio backdrop, soft side shadows, understated industrial design, no lettering or logo.
- **Anchor** — Photorealistic square ecommerce product photograph of a fictional graphite USB-C desktop dock. One compact horizontal matte charcoal aluminum rectangular dock with softly rounded corners, a few realistic USB-C and USB-A ports along the face, resting on a warm gray limestone plinth. Warm olive-gray seamless studio backdrop and soft directional shadows. Refined industrial design, front three-quarter camera angle, premium workspace catalog art direction. No text, brands, cables, hands or watermarks.
- **Meeting room** — Photorealistic landscape editorial photograph for a premium workspace equipment storefront category card. A small contemporary six-seat hybrid meeting room, warm walnut conference table, matte charcoal chairs, a tabletop conference microphone in the foreground and a wall-mounted display with a compact video bar. Warm daylight through a side window, muted olive wall and understated graphite materials, natural light, straight architectural composition, calm and polished. No people, logos, text, watermarks or lettering. Frame the central table, microphone, and screen so they remain visible in a wide crop.
