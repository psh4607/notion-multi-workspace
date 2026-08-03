# Notion Multi Workspace

A distributable Codex plugin backed by one OAuth-protected remote MCP server. It connects any number of Notion workspaces while exposing only four tools:

- `notion_connect_workspace`
- `notion_list_workspaces`
- `notion_search`
- `notion_fetch`

The number of tools is constant. Adding workspaces adds encrypted connection rows, not MCP servers or duplicate tools.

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

## Service documents

- [Privacy Policy](./PRIVACY.md)
- [Terms of Use](./TERMS.md)

For bugs and support requests, use this repository's GitHub Issues. Do not include Notion page content, OAuth tokens, or other secrets in an issue.
