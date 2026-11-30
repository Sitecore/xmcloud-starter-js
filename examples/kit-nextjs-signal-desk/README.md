# Signal & Desk

A bilingual workspace and AV demo storefront with one SitecoreAI site and a shared catalog for consumers and business buyers.

## Run locally

From this directory, run `npm ci` and `npm run dev`. Visit `http://localhost:3000/en` or `http://localhost:3000/es`. The bundled content works without service credentials.

- Select **New York** on the home page to preview the regional promotion.
- Search for **headphones** or **meeting** in English, or **auriculares** or **reuniones** in Spanish.
- Add Relay Wireless Headphones to the cart, review checkout, and complete the simulation.
- With Auth0 configured, sign in as a consumer or business buyer to change the homepage promotion. The business account can submit a simulated quote.

Cart quantities live in a first-party session cookie. Checkout and quote submission show a confirmation without taking payments, creating orders, or storing quote details.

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

The [structure module](../../authoring/items/signal-desk/SignalDesk.Structure.module.json) contains the reusable Storefront Page template, Product Page, Buying Guide, and Storefront Home. The repo's existing `sitecore.json` discovers the module.

From the repo root, validate with `dotnet sitecore ser validate -i SignalDesk.Structure`. After confirming the dedicated demo environment, preview the template push with `dotnet sitecore ser push -n <environment> -i SignalDesk.Structure --what-if`.

The demo tenant has a dedicated `signal-desk` site in the Signal Desk collection. The initial CMS pages are Home, Shop, and the English Relay product at `shop/relay-headphones`. Add and publish the buying guide and business pages as those demos progress. The app reads common title, summary, SEO and image fields, plus product specifications, guide body, and homepage promotions for the market, roles, and [demo segments](demo/DEMO-ACCOUNTS.md). Public `/es` URLs request `es-ES` in Sitecore.

Set `NEXT_PUBLIC_DEFAULT_SITE_NAME=signal-desk` and use the Live Context ID for `SITECORE_EDGE_CONTEXT_ID`. For the DAM demo, upload the two bundled photos and select an asset that publishes an HTTPS image URL in the page's Image field.

For local Page Builder, put the environment's Preview Context ID in `SITECORE_PREVIEW_CONTEXT_ID` and configure `SITECORE_EDITING_SECRET` from SitecoreAI Deploy. Run `npm run dev`, open the English Relay page in Page Builder, and select **Local host** with `http://localhost:3000`. Edit the product title or summary to test preview. The editing endpoints render existing storefront routes and editable text fields. Component placement and a shared editing host require their own integration.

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
