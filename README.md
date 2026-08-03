# Notion Multi Workspace

A distributable Codex plugin backed by one OAuth-protected remote MCP server. It connects any number of Notion workspaces while exposing only four tools:

- `notion_connect_workspace`
- `notion_list_workspaces`
- `notion_search`
- `notion_fetch`

The number of tools is constant. Adding workspaces adds encrypted connection rows, not MCP servers or duplicate tools.

## Why one MCP instead of one MCP per workspace?

A separate MCP server for every workspace multiplies the exposed tool surface. With `N` workspaces and `M` Notion tools, the client can end up seeing roughly `N × M` tools. That increases tool-selection ambiguity, configuration work, and the chance of querying the wrong workspace.

This plugin keeps one remote MCP server and stores workspace authorizations as data:

```text
Codex
  └─ one Notion Multi Workspace MCP
       ├─ connection A → workspace A
       ├─ connection B → workspace B
       └─ connection N → workspace N
```

The MCP surface therefore stays at four tools regardless of how many workspaces are connected. Search fans out across the selected connections and labels every result with its source workspace.

## Install in Codex

Add this repository as a Codex marketplace, then install the plugin:

```bash
codex plugin marketplace add psh4607/notion-multi-workspace
codex plugin add notion-multi-workspace@notion-multi-workspace
```

Restart Codex if prompted. The first use opens OAuth for both the MCP service and the first Notion workspace. No Notion developer account or integration token is required for installers.

## What installers do

1. Install the plugin from the marketplace.
2. Complete the Notion OAuth screen and choose the first workspace.
3. Ask Codex to connect another workspace. Open the one-time URL returned by `notion_connect_workspace` and choose that workspace in Notion.

Installers do **not** create integration tokens, use macOS Keychain, or maintain `workspaces.json`. The plugin publisher operates one Notion public integration and the remote MCP service.

## Architecture and security boundary

- Codex authenticates to `/mcp` using OAuth 2.1 with PKCE.
- Notion authorization is a separate upstream OAuth flow.
- D1 rows are scoped by `(user_id, bot_id)`. `bot_id` preserves multiple authorizations even when they target the same workspace.
- Notion access and refresh tokens are encrypted with AES-256-GCM before D1 storage.
- The encryption key and Notion client secret are Cloudflare Worker secrets.
- Additional-workspace links are random, one-use states in KV with a 10-minute TTL.
- The MCP surface is read-only. Search fans out; fetch requires one explicit connection ID.

## Publisher setup

### 1. Create the Notion public integration

Create a public integration in Notion and configure this redirect URI after choosing the Worker hostname:

```text
https://notion-multi-workspace.<your-subdomain>.workers.dev/oauth/notion/callback
```

Keep its OAuth client ID and secret for the Worker setup. End users never receive them.

### 2. Create Cloudflare storage

```bash
npx wrangler login
npx wrangler kv namespace create OAUTH_KV
npx wrangler d1 create notion-multi-workspace
```

Replace the placeholder KV and D1 IDs in `wrangler.jsonc` with the returned IDs, then regenerate types and apply the migration:

```bash
npm run cf-typegen
npx wrangler d1 migrations apply notion-multi-workspace --remote
```

### 3. Set Worker secrets

Set the Notion client ID and secret interactively. Generate the AES key without writing it into repository files:

```bash
npx wrangler secret put NOTION_CLIENT_ID
npx wrangler secret put NOTION_CLIENT_SECRET
openssl rand -base64 32 | npx wrangler secret put TOKEN_ENCRYPTION_KEY
```

### 4. Verify and deploy

```bash
npm install
npm run check
npx wrangler deploy
```

Set the deployed HTTPS MCP URL in the plugin manifest:

```bash
npm run plugin:set-url -- https://notion-multi-workspace.<your-subdomain>.workers.dev/mcp
```

The installable bundle lives under `plugin/` and currently targets `https://notion-multi-workspace.pst200.workers.dev/mcp`. Keeping it separate prevents Worker source and `node_modules` from being copied into an end user's plugin cache. Forked deployments should run `plugin:set-url` before registering their own marketplace.

## Local development

Copy `.dev.vars.example` to `.dev.vars`, use development-only Notion credentials, and use a tunnel with a stable HTTPS callback when testing the complete Notion OAuth flow. Unit tests, type checking, and Worker bundling do not require real credentials:

```bash
npm run check
```

The old stdio/Keychain implementation remains in `src/server.js` as a migration reference, but the plugin manifest now targets the remote Worker.

## Problems we hit and what fixed them

### Every installer had to create a Notion integration token

The first prototype loaded one token per workspace from macOS Keychain and `workspaces.json`. That works for one developer, but it is not a distributable plugin: every installer would need a Notion developer account, create integrations, copy tokens, and maintain local configuration.

**Fix:** the publisher owns one Notion public integration. Installers authorize each workspace through OAuth and never handle integration credentials.

### Multiple workspaces multiplied MCP tools

Registering one MCP instance per workspace duplicated the same Notion tools for every connection. Tool count and configuration both grew linearly with the number of workspaces.

**Fix:** use one aggregator MCP with a fixed tool set. Workspace connections are encrypted database rows, and tool inputs select or fan out across those rows.

### There are two separate OAuth flows

It is easy to treat authentication as one flow, but this service has two trust boundaries:

1. Codex authenticates to the remote MCP using OAuth 2.1 with PKCE.
2. The remote MCP authorizes access to each Notion workspace using Notion OAuth.

Mixing the two callback states causes expired-state errors or sends the user back to the wrong client.

**Fix:** keep separate endpoints and state records. MCP authorization completes the Codex session; Notion authorization creates or adds a workspace connection.

### The Marketplace said the public connection did not exist

The Notion connection was created under one Notion account, while the Marketplace Creator dashboard was opened under another signed-in account. The integration ID was valid, but the second account did not own it.

**Fix:** switch to the Notion account that owns the public connection before opening the Marketplace listing URL. A workspace being visible as a guest is not the same as owning its developer connection.

### Installing the plugin copied the whole Worker project

Pointing the marketplace entry at the repository root caused development files and potentially `node_modules` to be copied into the Codex plugin cache.

**Fix:** keep the installable bundle in `plugin/` and set the marketplace source to `./plugin`. Worker source, migrations, tests, and publisher dependencies remain outside the installed plugin.

### Read-only behavior still requested broad Notion permissions

Default or experimental capability settings can accidentally leave update, insert, comment, or user-profile access enabled even when the MCP only searches and fetches content.

**Fix:** enable only Notion content read capability and expose only read operations. The integration does not request Notion user-profile or email access.

### One workspace can be authorized more than once

Using only `workspace_id` as a unique key loses information when the same workspace is authorized again by a different Notion bot installation.

**Fix:** scope records by the MCP user and Notion `bot_id`. The workspace ID remains metadata; the bot ID identifies the authorization.

### A public Notion connection and a Marketplace listing are different releases

The OAuth connection can work for users before it appears in Notion Marketplace. Likewise, publishing this Git repository makes the Codex plugin installable but does not automatically submit the Notion listing.

**Fix:** treat them as two release tracks:

- Publish the Codex Git marketplace and verify installation from the remote repository.
- Create a separate Notion Marketplace listing with its icon, gallery image, install URL, privacy policy, terms, and review submission.

### Marketplace validation errors appeared only at submission time

The draft form initially looked valid, but final submission revealed additional server-side constraints one at a time:

- A listing name containing `Notion` was rejected by the brand-word filter. The UI rendered the incomplete message `Name 필드는 {word} 단어를 포함할 수 없습니다.` instead of naming the forbidden word.
- The initially chosen public URL slug was already reserved, but the duplicate-slug error did not appear until submission.
- A separate Marketplace Creator profile had to be created even though the Notion developer account and public connection already existed.

**Fix:** use a neutral listing name (`Multi Workspace Search`), choose a globally unique slug, and complete the Creator profile before expecting the draft to submit. These Marketplace-facing names do not change the Codex plugin ID or its installation command.

### The listing icon appeared to upload but disappeared after reload

Uploading an image only from the Marketplace listing form showed a preview, but the icon disappeared after reloading the draft. Final submission then returned only a generic publishing error.

**Fix:** open the public connection in the Notion developer portal and upload its persistent display icon from **Configuration → Display information → Edit**. After the connection itself showed the image instead of its initial letter, the Marketplace draft inherited the icon and submission succeeded.

## Troubleshooting

| Symptom | Likely cause | Resolution |
| --- | --- | --- |
| Marketplace says the connection cannot be found | Creator dashboard is using a different Notion account | Switch to the account that owns the public developer connection and reload the listing form |
| Submission shows `Name 필드는 {word}...` | The listing name contains a reserved brand word such as `Notion` | Use a neutral Marketplace listing name; the plugin package ID can remain unchanged |
| Submission says the connection slug is already used | Marketplace slugs are globally unique and the collision was checked late | Choose a more specific slug, such as one including the product or client name |
| Submission asks for more profile information | The Marketplace Creator profile is separate from the developer account | Create the Creator profile with a display name, unique handle, and short bio |
| Uploaded icon disappears after reloading the draft | Only the listing preview changed; the public connection still has its letter icon | Upload the display icon on the public connection in the developer portal, then reload the listing |
| Submission returns only a generic publishing error | A required server-side value, commonly the persistent connection icon, is still missing | Reopen the public connection and confirm its display icon, neutral name, public scope, and read-only capability before retrying |
| Plugin installs but tools are not visible | Codex has not reloaded the new plugin | Restart Codex, then confirm the plugin is enabled |
| First OAuth succeeds but another workspace is missing | The additional one-time URL expired or the wrong Notion workspace was selected | Run `notion_connect_workspace` again and complete the new URL within 10 minutes |
| Search returns no pages from a connected workspace | The integration was not granted the relevant pages | Reopen the connection in Notion and grant the required pages; the connector only sees authorized content |
| Forked deployment still calls the hosted public Worker | `plugin/.mcp.json` still contains the default URL | Run `npm run plugin:set-url -- https://your-worker.example/mcp` before publishing the fork |
| Plugin cache is unexpectedly large | Marketplace source points at the repository root | Keep `.agents/plugins/marketplace.json` pointed at `./plugin` |
| Notion OAuth callback reports expired state | A one-time link was reused or took longer than 10 minutes | Start the authorization flow again; states are intentionally single-use |

## Service documents

- [Privacy Policy](./PRIVACY.md)
- [Terms of Use](./TERMS.md)

For bugs and support requests, use this repository's GitHub Issues or email [psh30095@gmail.com](mailto:psh30095@gmail.com). Do not include Notion page content, OAuth tokens, or other secrets in a public issue.
