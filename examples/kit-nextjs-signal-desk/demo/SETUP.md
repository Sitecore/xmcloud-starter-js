# Rebuild the Signal & Desk demo

Use this guide from a fresh checkout. Signal & Desk is one bilingual storefront with consumer and business journeys. The repo supplies the Next.js app, Sitecore serialized items, DAM imagery and metadata, and the import scripts. Each demo environment supplies its own service accounts, credentials, and delivery hostnames.

## 1. Run the storefront locally

Use Node.js 24 to match the Vercel project. From the repo root, run:

```powershell
Set-Location examples/kit-nextjs-signal-desk
npm ci
npm run dev
```

Open `/en` and `/es` on the URL printed by Next.js. The bundled storefront works with no external credentials. To connect services, copy [.env.remote.example](../.env.remote.example) to `.env.local` and fill in values for the target environment. Restart Next.js after editing the file.

## 2. Restore SitecoreAI authoring content

Use a dedicated demo authoring environment with English and Spanish (Spain). From the repo root, restore the local .NET tools and check the CLI connection. For authentication, aliases, and tenant discovery, follow the [SitecoreAI operations runbook](../../../docs/sitecoreai-operations.md).

```powershell
dotnet tool restore
dotnet sitecore env list
$demoAuthoringAlias = '<your-verified-authoring-alias>'
dotnet sitecore ser validate -i 'SignalDesk.*'
dotnet sitecore ser push -n $demoAuthoringAlias -i 'SignalDesk.*' --what-if
# Review the target and item paths before applying.
dotnet sitecore ser push -n $demoAuthoringAlias -i 'SignalDesk.*'
```

The [serialization modules](../../../authoring/items/signal-desk) restore the templates, renderings, placeholders, media, and site items. Confirm `signal-desk` is listed in Channels, with the site root at `/sitecore/content/signal-desk/signal-desk`. If the environment needs channel registration, use the [site provisioning steps](../../../docs/sitecoreai-operations.md#provisioning-and-content) for that root. Review any existing collection before creating a site with the same name. Publish the site and its required dependencies.

In Page Builder, open Shop, Search, Cart, and Product Details under Home in both languages. Check the component areas above and below the fixed storefront UI. Product Details uses a sample product in Page Builder. Open the Featured Product from Home or a product from Shop to verify its public URL and structured data. The [commerce authoring instructions](../README.md#page-builder-demo-component-catalog) describe the shared page.

On Home, verify the Featured Product and Featured Article datasources in the Content tab in English and Spanish. Enable `ENABLE_DEMO_MARKET_SWITCH` on presentation hosts that need the simulated New York guest scenario. The switch is off by default.

Set `NEXT_PUBLIC_DEFAULT_SITE_NAME=signal-desk` and provide the environment's Live Context ID. For Page Builder also provide the Preview Context ID and editing secret, then select **Local host** with the exact port from Next.js. Verify Home, Shop, Resources, and For business in both languages. Select **Storefront Hero** and confirm the datasource fields can be edited.

## 3. Seed Content Hub DAM

### Add Spanish before the first batch push

1. In Content Hub, open **Manage → Portal languages**. If Spanish (Spain) is missing, click **+ Portal language**, set **Name** to **Spanish (Spain)** and **Culture** to `es-ES`, then save. [Manage portal languages](https://doc.sitecore.com/ch/en/users/content-hub/manage-portal-languages.html)
2. Open **Manage → Settings → Localization → Cultures**. Confirm that both `en-US` and `es-ES` are present. Add `es-ES` and save if needed. These are the DAM content cultures used for descriptions, alt text, and tag labels. [Content Hub localization settings](https://doc.sitecore.com/ch/en/users/content-hub/settings.html)

### Configure and run the batch importer

1. In **Manage → OAuth clients**, create and enable a client for the batch. Set **Client Type** to **Client Credentials** and select the batch account under **Users**. Use the exact **Client ID** from the client record. Set or generate its **Client Secret** and store it securely. The selected account needs Create, Read, and Update on the assets and tags the batch manages. [Create a Content Hub OAuth client](https://doc.sitecore.com/ch/en/users/content-hub/create-an-oauth-client.html)
2. From the storefront directory, seed Relay first. Open it in Content Hub and switch between `en-US` and `es-ES`. Verify **Description**, **Alt text**, and readable labels under **Image analysis → Tags** in both cultures before seeding the full batch. Use a persistent checkpoint path outside the checkout. Enter the OAuth client ID and secret when prompted.

   ```powershell
   $demoDamUrl = 'https://<your-content-hub-host>'
   $demoDamCheckpoint = Join-Path $env:LOCALAPPDATA 'signal-desk-demo-dam.json'
   .\scripts\Import-DamAssets.ps1 -ContentHubUrl $demoDamUrl -Checkpoint $demoDamCheckpoint -File 'products/relay-wireless-headphones.png'
   .\scripts\Import-DamAssets.ps1 -ContentHubUrl $demoDamUrl -Checkpoint $demoDamCheckpoint
   ```

   Choose a separate checkpoint for each target sandbox. The [asset manifest and importer guide](asset-copies/README.md) describe the image library, tag vocabulary, and how to resume or repair an import. Use the IDs from the new checkpoint for any follow-on DAM reference work.
3. In Content Hub, open **Create** as the upload account or impersonate it with an authorized administrator. Submit the verified photos for review and approve them through the sandbox workflow.

### Connect the SitecoreAI authoring environment to DAM

1. In Content Hub, go to **Manage → Users → + User**. Create a dedicated connector account, enable its **Media** module, and give it access to the approved assets it needs to browse and select. Set a Content Hub password for that account using the instance's local password flow. The connection string uses the Content Hub **Username** and that password. [Manage users in Content Hub](https://doc.sitecore.com/ch/en/users/content-hub/manage-users-in-content-hub.html)
2. Go to **Manage → OAuth clients → + OAuth Client**. Give the connector client a name and a **Client ID**, then generate or set its **Client Secret**. Enable **Resource Owner Password Credentials** for the username/password connection and save the client with **Is Enabled** checked. If the form requires **Redirect Url**, supply a valid HTTPS URL for the integration. The password grant does not perform a browser redirect. Keep the OAuth client secret and the connector user's password as separate values. The batch client above uses **Client Credentials**, where the selected user supplies the permissions. [Content Hub OAuth grants](https://doc.sitecore.com/ch/en/developers/cloud-dev/authentication-1523380.html)
3. In Content Hub, open **Manage → Settings → PortalConfiguration → CORSConfiguration**. Add and save both origins:

   - `https://pages.sitecorecloud.io/` for Page Builder.
   - `https://<your-sitecoreai-authoring-host>/` for the authoring environment. Copy the hostname from **SitecoreAI Deploy → Projects → your environment → Details**.

4. In the same SitecoreAI Deploy environment, open **Variables**. Add these four variables with **Target** set to **CM**. Mark the entire connection string as **Secret**.

   | Variable | Value |
   | --- | --- |
   | `Sitecore_ConnectionStrings_DAM_dot_ContentHub` | `ClientId=<connector-client-id>;ClientSecret=<connector-client-secret>;UserName=<connector-user>;Password=<connector-password>;URI=https://<your-content-hub-host>/;` |
   | `Sitecore_ConnectionStrings_DAM_dot_SearchPage` | `https://<your-content-hub-host>/en-us/sitecore-dam-connect/approved-assets` |
   | `Sitecore_ConnectionStrings_DAM_dot_ExternalRedirectKey` | `Sitecore` |
   | `SITECORE_AppSettings_damEnabled__define` | `yes` |

5. Follow Sitecore's CSP guidance for the Content Hub and rendition hosts, then select **Options → Build and deploy** for the SitecoreAI environment. [SitecoreAI DAM connector setup](https://doc.sitecore.com/sai/en/developers/sitecoreai/sitecore-connect-for-content-hub/enabling-sitecore-cmp-and-dam-in-sitecoreai/enable-the-dam-connector-in-an-environment-deployed-to-sitecoreai.html)
6. In Page Builder, select the **Storefront Hero** Image field and pick an approved asset from the **Content hub** tab. Verify the image in Preview and after publishing. For images that should come from DAM in the demo, select the corresponding asset from the target sandbox and verify its public rendition and alt text in each locale. The current serialized storefront starts with Media Library references.

### Seed the Content Hub product catalog

From the storefront directory, run this after importing the DAM photos. Use an OAuth account that can create and read Content Hub products, product families, product categories, brands, and catalogs, and read the existing product images.

```powershell
.\scripts\Import-DamAssets.ps1 -ContentHubUrl $demoDamUrl -ProductCatalog
```

The [product seed](product-catalog.json) creates one **Signal & Desk** commerce catalog and one brand, plus 25 products, five in each family. Each family links to a matching category and the brand. Each product has a stable SKU, English and Spanish labels and a short description in both languages, and a master image linked to the existing DAM asset. The batch uploads new seed images with bilingual metadata, then links the catalog cover and each family cover as master assets. The seed verifies the category-to-family-to-product paths and reuses matching records on rerun. In Content Hub, open **Products → Commerce catalogs → Signal & Desk** and check the list. Open **Relay Wireless Headphones** to verify an example product and its image. [Content Hub product creation](https://doc.sitecore.com/ch/en/users/content-hub/add-a-product.html)

#### Create public product previews

The catalog batch creates public links for approved product master images with a generated Preview rendition. It reuses usable links and verifies anonymous image delivery. Use an OAuth identity that can create public links. The storefront uses its own read-only OAuth identity to resolve them.

Approve any newly imported product images through Content Hub, then run the links-only batch. This command also works in a sandbox where the products and images were already seeded.

```powershell
.\scripts\Import-DamAssets.ps1 -ContentHubUrl $demoDamUrl -ProductPublicLinks
```

To validate one product first, add `-ProductSku SD-TONE-01`. Check **Public links** on the asset and load its Shop card and detail page. The batch publishes the existing Preview rendition. The master file remains in DAM as the source. [Content Hub public links](https://doc.sitecore.com/ch/en/users/content-hub/create-public-links.html)

#### Localized display names

Content Hub stores a shared `ProductName` and a multilingual `ProductLabel`. In the seeded sandbox, the product entity display template uses `ProductName`, so some admin headings show the shared name. The product's **Label** and **Short description** fields show the selected culture. Product families and categories follow the same pattern with their own Name and Label fields.

Set the server-side `CONTENT_HUB_ORIGIN`, `CONTENT_HUB_CLIENT_ID`, and `CONTENT_HUB_CLIENT_SECRET` using the [environment example](../.env.remote.example). Use a read-only OAuth client with Client Credentials and access scoped to the demo catalog, products, and their public image links. Restart the rendering host and open the Relay link from Home. Verify that the description matches Content Hub in both languages. The storefront also supports the bundled Relay and Anchor fixtures for setup without Content Hub credentials. The sandbox seed carries product facts and image relationships. The [demo price seed](price-seed.json) supplies simulated USD prices by SKU for Shop and product details.

The storefront maps `en` to `en-US` and `es` to `es-ES`, uses `ProductLabel` for display, and falls back to `ProductName` when needed. `ProductNumber` is the SKU across locales. Shop resolves cards and images in batches of 12, with a category selector backed by the Content Hub category and product-family relations. Connected products use public Content Hub renditions of their master assets. Verify a Shop card and its product detail page with a public rendition and scroll past the first batch. [Content Hub product fields](https://doc.sitecore.com/ch/en/users/content-hub/add-a-product.html) · [Public renditions](https://doc.sitecore.com/ch/en/developers/cloud-dev/public-links.html)

### Seed the DAM asset collections

After the photo and product seed, run this from the storefront directory. The OAuth account needs permission to create and update collections and read the linked assets.

```powershell
.\scripts\Import-DamAssets.ps1 -ContentHubUrl $demoDamUrl -Collections
```

The [collection seed](dam-collections.json) groups existing DAM assets into **Hybrid Meeting Room Essentials** (Product) and **Focused Desk Refresh** (Campaign). The importer verifies each collection, adds missing asset links, and fills in missing covers on rerun. It preserves covers chosen by authors. In **Collections**, check the cover thumbnail beside each collection name and the five asset thumbnails inside each collection.

To demo access, open a collection's **User access** dialog and assign the intended Content Hub user or group a role such as **Reader** or **Contributor**. Their group policy must also grant read access to the relevant assets. The seed leaves sharing and user assignments to the sandbox administrator. [Share collections internally](https://doc.sitecore.com/ch/en/users/content-hub/share-collections-internally.html) · [Collection and asset permissions](https://doc.sitecore.com/ch/en/users/content-hub/user-access-and-permissions.html)

## 4. Connect the hosted storefront and demo services

The [demo stock seed](stock-seed.json) provides initial quantities by SKU for the simulated checkout. Restart the Node rendering host to reset its inventory. See the [stock demo](../README.md#demo-stock) for the checkout walkthrough and deployment behavior.

| Integration | Setup and verification |
| --- | --- |
| Vercel | Link the Git repo, set `examples/kit-nextjs-signal-desk` as the project root and `main` as the production branch. Configure environment variables, including the three `CONTENT_HUB_*` values for the live catalog. Verify the commit and both languages on the production URL. See the [Vercel runbook](../../../docs/sitecoreai-operations.md#vercel-production-deployment). |
| Auth0 | Configure the app and seed the four [demo accounts](DEMO-ACCOUNTS.md). Verify consumer and business promotions plus simulated checkout and quoting. Follow the [Auth0 setup](../README.md#connect-auth0). |
| Search, analytics, personalization, Scrunch, and Send | Follow the [integration notes](../README.md#search-personalization-analytics-and-ai-visibility) for current wiring and remaining tenant setup. DAM tags support asset discovery. Each storefront search, analytics, or AI visibility demo has its own configuration. |

When adding a demo capability, update this guide with the repo seed or script, the tenant setup still required, and a check that shows the capability is ready. Pull and commit changes to serialized Sitecore items after authoring updates. Keep credentials in the service configuration or local prompts.
