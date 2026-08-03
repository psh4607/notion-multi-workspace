# Self-hosting and publisher setup

You do not need this guide to install the hosted Codex plugin. Follow it only when operating your own Notion public integration and remote MCP server.

## 1. Create the Notion public integration

Create a public integration in Notion and configure this redirect URI after choosing the Worker hostname:

```text
https://notion-multi-workspace.<your-subdomain>.workers.dev/oauth/notion/callback
```

Keep its OAuth client ID and secret for the Worker setup. End users never receive them. Version 0.3.0's full operation allowlist needs these Notion connection capabilities:

- Read content
- Update content
- Insert content
- Read comments
- Insert comments
- User information without email addresses

Do not enable email-address access. If your fork removes operations, remove the corresponding capabilities as well. Changing capabilities on a public integration requires existing users to re-authorize and may require updating your listing, privacy disclosures, and Notion review before deployment.

## 2. Create Cloudflare storage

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

## 3. Set Worker secrets

Set the Notion client ID and secret interactively. Generate the AES key without writing it into repository files:

```bash
npx wrangler secret put NOTION_CLIENT_ID
npx wrangler secret put NOTION_CLIENT_SECRET
openssl rand -base64 32 | npx wrangler secret put TOKEN_ENCRYPTION_KEY
```

## 4. Verify and deploy

```bash
npm install
npm run check
npx wrangler deploy
```

Set the deployed HTTPS MCP URL in the plugin manifest:

```bash
npm run plugin:set-url -- https://notion-multi-workspace.<your-subdomain>.workers.dev/mcp
```

The installable bundle lives under `plugin/`. Keep the marketplace source pointed at `./plugin` so Worker source, tests, publisher dependencies, and `node_modules` are not copied into an installer's plugin cache.

## Local development

Copy `.dev.vars.example` to `.dev.vars`, use development-only Notion credentials, and use a tunnel with a stable HTTPS callback when testing the complete OAuth flow.

Unit tests, type checking, and Worker bundling do not require real credentials:

```bash
npm run check
```

The legacy stdio/Keychain implementation remains in `src/server.js` as a migration reference. The distributed plugin targets the remote Worker.
