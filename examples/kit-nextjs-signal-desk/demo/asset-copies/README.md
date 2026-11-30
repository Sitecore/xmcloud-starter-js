# Signal & Desk asset reference copies

This folder keeps a copy of the demo imagery for review, recovery, and reimport. Treat the copies as read-only references. Authors select and manage the working assets in Content Hub DAM or the SitecoreAI Media Library.

| Folder | Contents |
| --- | --- |
| [products](products/) | Catalog photography and the original storefront images for Relay Headphones and Anchor Dock |
| [articles](articles/) | Editorial photography for workspace guides, including the original workspace and meeting-room images |
| [catalog-covers](catalog-covers/) | The commerce catalog and five product family covers |
| [branding](branding/) | The existing dashboard thumbnail, Content Hub logo, notification icon, and favicon |

[asset-metadata.json](asset-metadata.json) is the source for the 55 photo records. It contains English and Spanish titles, descriptions, and alt text. The importer uses a shared English title when the target Title field is shared. `category` and `tags` supply descriptive search keywords. `damTags` contains a controlled set of reusable terms for the actual **Image analysis → Tags** field, such as `audio`, `desk setup`, and `hybrid work`. Use existing terms for new imagery when they fit. These asset tags help DAM users find images. Storefront indexing and analytics require their own configuration. [Content Hub image tags](https://doc.sitecore.com/ch/en/developers/cloud-dev/read-asset-metadata.html)

Each photo's `contentHubAssetId` identifies its existing asset in the original Signal & Desk sandbox. A fresh sandbox gets its own IDs, which the importer records in the checkpoint. Product records can use those IDs to reference their images.

The importer uses one shared tag entity per term, with an English label from the manifest and a Spanish label from [dam-tag-labels.es-ES.json](dam-tag-labels.es-ES.json). Add a Spanish label to that file when introducing a new term. To fill missing tag labels on an existing batch, rerun with `-ExistingOnly`. Existing labels are preserved.

The image copies have the Windows read-only attribute in this workspace. Git preserves the files across checkouts. The read-only attribute is local to this checkout.

Keep uploads, approval, and asset metadata changes in Content Hub for the DAM library. Existing storefront and theme files continue to have their own source locations, recorded in the manifest. Record a new reference copy when an image is added or replaced so the demo library can be rebuilt from the repo.

## Batch upload to Content Hub

Run the [PowerShell launcher](../../scripts/Import-DamAssets.ps1) from the Signal & Desk app directory. It uses Node.js 22 or newer and prompts locally for the OAuth client ID and secret. Client Credentials is the default. Enter `P` for a client configured to use a Content Hub username and password. The account needs Create, Read, and Update on the assets and Read and Create on the tag entities. Enable `en-US` and `es-ES` before importing. Follow the [demo setup guide](../SETUP.md#3-seed-content-hub-dam) for a new sandbox.

```powershell
# Inspect an existing asset, including its workflow state and read/write access.
.\scripts\Import-DamAssets.ps1 -InspectAssetId 37161

# Import or complete the metadata and tags for the Relay pilot.
.\scripts\Import-DamAssets.ps1 -File 'products/relay-wireless-headphones.png'

# Import or complete the full photo batch.
.\scripts\Import-DamAssets.ps1

# Update only previously imported images.
.\scripts\Import-DamAssets.ps1 -ExistingOnly
```

The [importer](../../scripts/import-dam-assets.mjs) reuses checkpoint IDs, the original sandbox IDs, or uniquely matching imported filenames before uploading. It fills missing English and Spanish fields, preserves existing translations, and adds missing tag links alongside existing ones. It verifies the metadata and tag links after saving. Use `-ContentHubUrl` and `-Manifest` to target a different sandbox or batch. Rerun with the same manifest and checkpoint to resume. Use `-Checkpoint` to save the asset IDs and upload progress outside the temporary folder. Credentials are entered in the terminal and kept in memory.

The importer uploads files before adding metadata so Content Hub can process the images. It reads back tag links separately and retries links that are still missing. If tag verification stops the batch, it reports the asset ID and missing tag names. The next run reuses the recorded uploads.

If a newly uploaded photo is missing from **Assets** or the SitecoreAI approved-assets picker, check its lifecycle and the current user's Read permission. For this batch, use [asset 37161](https://signal-desk-dam.sitecoresandbox.cloud/api/entities/37161) in a browser tab signed in to Content Hub or run the inspection command. Approval is handled in the Content Hub asset workflow. [Content Hub asset review](https://doc.sitecore.com/ch/en/users/content-hub/asset-review.html)

The Signal & Desk import used the Standard repository. Sampled assets were in Created status and had a master file, preview, and thumbnail. **Background processes** is a personal job list. Compare the browser account with the OAuth user that created the asset, and use **Manage → Stats → Current activity** to check instance-wide processing. [Content Hub processing activity](https://doc.sitecore.com/ch/en/users/content-hub/current-activity.html)
