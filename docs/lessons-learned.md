# Architecture decisions and lessons learned

This document records the design and publishing problems encountered while turning a local multi-workspace prototype into a distributable Codex plugin.

## Local tokens did not scale to installers

The first prototype loaded one token per workspace from macOS Keychain and `workspaces.json`. That works for one developer, but every installer would need a Notion developer account, create integrations, copy tokens, and maintain local configuration.

The publisher now owns one Notion public integration. Installers authorize workspaces through OAuth and never handle integration credentials.

## Multiple MCP instances multiplied tools

Registering one MCP instance per workspace duplicated the same tools for every connection. With `N` workspaces and `M` tools, the client could see roughly `N × M` tools.

One aggregator MCP now keeps a fixed tool set. Workspace connections are encrypted database rows, and tool inputs select or fan out across those rows.

## MCP OAuth and Notion OAuth are separate flows

The service has two trust boundaries:

1. Codex authenticates to the remote MCP using OAuth 2.1 with PKCE.
2. The remote MCP authorizes each Notion workspace using Notion OAuth.

The flows use separate endpoints and state records. MCP authorization completes the Codex session; Notion authorization creates or adds a workspace connection.

## The developer and Marketplace accounts must match

The Marketplace initially reported that a valid public connection did not exist. The connection had been created under one Notion account while the Creator dashboard was open under another.

The fix was to switch to the account that owns the public developer connection. Seeing a workspace as a guest is not the same as owning its connection.

## The installable plugin needs its own bundle directory

Pointing the marketplace entry at the repository root copied development files and potentially `node_modules` into the Codex plugin cache.

The installable bundle now lives in `plugin/`, and `.agents/plugins/marketplace.json` points at `./plugin`.

## Capabilities must match the published tool surface

The first release needed content-read capability only. Adding user-invoked mutations means the Notion public integration, consent copy, privacy policy, Marketplace listing, and MCP annotations must all describe the same write surface.

The integration still avoids email-address access, but the user endpoints require the narrower “user information without email addresses” capability. Comment endpoints likewise require separate comment capabilities. Write operations are allowlisted and require an explicit connection ID so adding capability does not reintroduce cross-workspace ambiguity.

## `bot_id` identifies an authorization

The same workspace can be authorized more than once. Treating `workspace_id` as unique would overwrite a separate bot installation.

Connection records are scoped by the MCP user and Notion `bot_id`. The workspace ID remains metadata.

## Codex and Notion publishing are separate releases

Publishing the Git repository makes the Codex plugin installable. It does not submit the Notion Marketplace listing. Likewise, a public Notion OAuth connection works before Marketplace approval.

The release process therefore has two tracks: publish and verify the Codex Git marketplace, then submit the separate Notion listing.

## Marketplace validation happened late

Several constraints appeared only during final submission:

- A listing name containing `Notion` triggered the incomplete message `Name 필드는 {word} 단어를 포함할 수 없습니다.`
- The original public URL slug was already reserved.
- A Marketplace Creator profile was required separately from the developer account.

The submitted listing uses the neutral name `Multi Workspace Search`, a unique slug, and a completed Creator profile. These Marketplace-facing names do not change the Codex plugin ID.

## The icon must persist on the public connection

Uploading an image only from the listing form showed a preview, but it disappeared after reloading. Submission then returned a generic publishing error.

Uploading the display icon from **Developer portal → Configuration → Display information → Edit** made it persist on the public connection. The listing inherited that icon and submitted successfully.

## Detailed troubleshooting

| Symptom | Likely cause | Resolution |
| --- | --- | --- |
| Marketplace cannot find the connection | Creator dashboard is using a different Notion account | Switch to the account that owns the public connection |
| Submission shows `Name 필드는 {word}...` | The name contains a reserved brand word | Use a neutral Marketplace listing name |
| Connection slug is already used | Marketplace slugs are globally unique | Choose a more specific slug |
| Submission requests profile information | The Creator profile is separate | Add a display name, unique handle, and short bio |
| Icon disappears after reloading | Only the listing preview changed | Upload the display icon on the public connection |
| Submission returns a generic publishing error | A required server-side value is missing | Confirm the persistent icon, neutral name, public scope, and minimum capabilities |
| Fork still calls the hosted Worker | `plugin/.mcp.json` contains the default URL | Run `npm run plugin:set-url -- https://your-worker.example/mcp` |
| Plugin cache is unexpectedly large | Marketplace source points at the repository root | Point the marketplace source at `./plugin` |
| OAuth callback reports expired state | A one-time link was reused or expired | Start the authorization flow again within 10 minutes |
