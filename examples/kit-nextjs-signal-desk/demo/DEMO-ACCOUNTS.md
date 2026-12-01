# Signal & Desk demo accounts

Use one storefront and one Auth0 database connection. Start with four synthetic accounts to show two segments within each buyer type. The [account manifest](demo-accounts.json) holds the aliases, Auth0 roles, and segment values. Use a demo email domain you control and store credentials in the demo team's password manager.

| Auth0 email alias | Role and segment | Start on the homepage, then show |
| --- | --- | --- |
| `signal-desk-home-office` | Consumer · `home_office` | **Find your focus in the home office.** Open Relay headphones, add them to the cart, and complete simulated checkout. |
| `signal-desk-hybrid-worker` | Consumer · `hybrid_worker` | **Bring your workspace wherever work takes you.** Open the catalog, search for headphones, and show product filtering in Spanish. |
| `signal-desk-meeting-rooms` | Business buyer · `meeting_room_buyer` | **Plan a hybrid meeting room for six.** Open the buying guide, then follow it to the business page. Use the guide as the Scrunch AEO example once connected. |
| `signal-desk-procurement` | Business buyer · `multi_site_procurement` | **Equip meeting rooms across your offices.** Open the business page and submit a simulated quote for three rooms. |

## Provision in Auth0

1. In the demo tenant, create four database users using the manifest aliases and your demo email domain. Give each a unique password.
2. Assign each user its listed Auth0 role. In that user's **App Metadata**, save its `app_metadata` value from the manifest. For example, enter `{"demo_segment":"home_office"}` for the home-office user.
3. Deploy the [Post Login Action](../README.md#connect-auth0). It adds the role and segment claims to a fresh sign-in. The role controls access to the quote form. The segment selects a homepage promotion within that role.

## Run the demo

Set `ENABLE_DEMO_MARKET_SWITCH=true` on the demo rendering host and restart it. Start signed out and select **New York** on Home to simulate the guest location example. Then sign in as the two consumers in turn to show two promotions within the same role. Repeat with the two business buyers to show a buying guide versus a quote. Use a separate browser profile for each account when recording CDP activity, and sign in again after changing the Auth0 metadata.

The **Storefront Home** template has language-versioned fields named `HomeOfficePromotion`, `HybridWorkerPromotion`, `MeetingRoomPromotion`, and `ProcurementPromotion`. Authors can edit the promotion copy in the CMS once the site is connected. Until then the storefront uses the bundled English and Spanish copy. A missing or mismatched segment falls back to the role's default promotion.

With demo analytics enabled and consent given, the storefront sends the opaque account identifier and the segment key in the Sitecore identity event. To demo tenant-managed targeting, confirm the event in the sandbox, then configure and validate the corresponding Sitecore CDP or Personalize rules using the same segment keys. The storefront's current promotion selection uses the signed-in Auth0 session.
