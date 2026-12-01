# SitecoreAI operations for Signal & Desk

Work from the repository root. Signal & Desk is one bilingual storefront with B2C and B2B journeys. Its [Next.js app](../examples/kit-nextjs-signal-desk/README.md) and [serialization modules](../authoring/items/signal-desk) live in this repo.

## Target environment

Use the [demo authoring environment's Sites tab](https://deploy.sitecorecloud.io/projects/72fu0gOkitbwk5XAGcBNAR/cm-environments/73KND5B5OKFdPjC7rMfL5h/sites?organization=org_Q1BuAv0vXgyix6mK) for Signal & Desk unless the user identifies a different target. Developer MCP verified the new site as `signal-desk` with root `/sitecore/content/signal-desk/signal-desk`. Use the returned IDs and roots to scope further changes.

## Developer MCP and OAuth

The MCP server is named `sc-developer` and uses `https://edge-platform.sitecorecloud.io/mcp/developer`. Check the tools exposed to the current session and prefer the direct Developer MCP tools when available. The `sitecore-docs` MCP searches documentation. Scrunch has its own connection.

Run `codex mcp list` to inspect local registration. Verify access with a read-only `list_sites` call. If OAuth is missing or rejected, run `codex mcp login sc-developer`, tell the user to finish the browser sign-in when prompted, and wait for the command to report success. A successful login confirms the saved OAuth connection. A successful site listing confirms usable authoring access and lets you verify the target environment.

### Local fallback from a chat without Developer MCP tools

Use the installed Codex CLI as a JSON-RPC client bridge. Launch `codex app-server --listen stdio://` as a subprocess and keep its stdin and stdout open. Use the existing OAuth connection managed by Codex. Send one JSON message per line, wait for the response with the matching ID, and close the subprocess when finished. This sequence was used to list the demo sites from a chat that exposed only the documentation tools:

| Order | Method | Params |
| --- | --- | --- |
| 1 | `initialize` | `{"clientInfo":{"name":"sitecore-local","version":"1.0"},"capabilities":{"experimentalApi":true}}` |
| 2 | `initialized` | Notification with no request ID |
| 3 | `mcpServerStatus/list` | `{"serverName":"sc-developer","detail":"toolsAndAuthOnly"}` |
| 4 | `thread/start` | `{"cwd":"C:\\Repository\\sitecoreai-starter","ephemeral":true}` |
| 5 | `mcpServer/tool/call` | `{"threadId":"<result.thread.id>","server":"sc-developer","tool":"list_sites","arguments":{}}` |

Use the tool names and input schemas returned in step 3 for later calls. An ephemeral thread supplies a tool-call context. This workflow needs no model turn. If required, request network and local OAuth-store access through the shell tool's approval flow. Parse the returned content and report the relevant site names, IDs, or operation results. Keep credentials out of commands, logs, and the repo.

[Codex App Server protocol](https://learn.chatgpt.com/docs/app-server) · [Sitecore Developer MCP](https://doc.sitecore.com/sai/en/developers/sitecoreai/sitecore-developer-mcp-server.html)

## Provisioning and content

- **Site and collection.** Use SitecoreAI Channels or the Sites API for site provisioning. The Sites API uses separate environment automation credentials. Developer MCP can discover sites and create content under an existing parent. Confirm the site exists before creating content and verify provisioning by listing the site again.
- **Authoring.** Map the requested changes to the correct site, content type, parent, and language. Re-read the resulting items after creating or updating them. Publish when requested. For Signal & Desk, author English first, then add Spanish versions.
- **Storefront.** Use the app README for rendering and delivery configuration. The shared Product Details item supplies the component layout. The storefront generates Product JSON-LD from the runtime catalog. Verify both the rendered page and the JSON-LD after changing the catalog source.

[Create a site](https://doc.sitecore.com/sai/en/users/sitecoreai/build-digital-experiences/create-and-manage-sites/create-a-site.html) · [Sites API authorization](https://api-docs.sitecore.com/sai/sites-api/section/authorization)

## Sitecore CLI and serialization

The Sitecore CLI (`dotnet sitecore`) and Developer MCP maintain separate login state. Run `dotnet sitecore env list` from the repo root and verify that the alias resolves to the intended authoring host before using it. The existing `authoring` alias may need its own reauthentication if the CLI reports an expired refresh token.

1. Validate the structure locally with `dotnet sitecore ser validate -i SignalDesk.Structure`.
2. Preview a scoped push with `dotnet sitecore ser push -n <verified-alias> -i SignalDesk.Structure --what-if`. Review the item paths and operations before applying the requested push.
3. The [demo content module](../authoring/items/signal-desk/SignalDesk.DemoContent.module.json) scopes the snapshot to the Signal Desk collection. Pull it and its structure dependency with `dotnet sitecore ser pull -n <verified-alias> -i 'SignalDesk.*'`. Check the resulting YAML for page items, language versions, and the presentation and layout dependencies required for a restore.
4. Verify reproducibility by validating the modules, restoring to a clean demo environment, publishing, and checking the storefront. The structure module alone restores templates and fields. A full restore also needs the site and content snapshot, required rendering items, and the rendering host configuration.

[Sitecore CLI serialization reference](https://doc.sitecore.com/sai/en/developers/sitecoreai/sitecore-command-line-interface/the-cli-serialization-command.html)

## Vercel production deployment

The dedicated [signal-desk Vercel project](https://vercel.com/rdl12/signal-desk) is linked to `rdl21/xmcloud-starter-js` under the RDL team (`rdl12`). It uses Next.js, Node.js 24, and `examples/kit-nextjs-signal-desk` as its project root. Vercel confirmed that `main` is the Production branch and Git-triggered deployments are enabled. The storefront directory still needs to reach GitHub `main` for the first Git-based production deployment.

For Vercel access, use the official user-wide `vercel` MCP at `https://mcp.vercel.com` and verify it with `list_teams`. The local Codex app-server discovery and tool-call sequence above also works for checking whether Vercel tools are available. Verify separate CLI access with `vercel whoami`. Follow Vercel's confirmation flow for MCP changes.

- Use a separate Vercel project with its own root directory for each additional storefront in this repo.
- Verify that the first merge to `main` containing the storefront builds the app and promotes the deployment to its production URL. The repo's existing review and merge workflow still applies.
- Configure the Production environment from the storefront's [environment variable example](../examples/kit-nextjs-signal-desk/.env.remote.example). Set the Sitecore site name and delivery context, the public storefront origin, and the Auth0 application base URL. Keep Auth0 secrets and server-side API keys in Vercel environment settings. Add the production Auth0 callback and logout URLs before checking sign-in.
- Use the Live Context ID as the server-side `SITECORE_EDGE_CONTEXT_ID` for production delivery. Set `SITECORE_PREVIEW_CONTEXT_ID` as a server-side secret when the Vercel host serves Page Builder. Before enabling browser analytics, supply a separately scoped client Context ID in `NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID`. Keep master Context IDs out of browser bundles. [Sitecore Context IDs](https://doc.sitecore.com/portal/en/developers/sitecore-cloud-portal/context-ids.html)
- Before deploying the Content Hub-backed catalog, verify `CONTENT_HUB_ORIGIN`, `CONTENT_HUB_CLIENT_ID`, and `CONTENT_HUB_CLIENT_SECRET` in **signal-desk → Settings → Environment Variables** for Production. Set all three for Preview too if it should use the live catalog. Use the read-only catalog OAuth client and mark its client secret as **Secret**. Start a new deployment and check the featured Relay product in both languages against Content Hub.
- Verify the deployed Git commit, English and Spanish pages, the Sitecore-authored commerce layout, product facts and JSON-LD, Auth0 sign-in for both buyer roles, and simulated checkout over the production URL. Use the public origin for the Scrunch connection when ready.

[Vercel Git deployment documentation](https://vercel.com/docs/git) · [Vercel monorepo project roots](https://vercel.com/docs/monorepos)
