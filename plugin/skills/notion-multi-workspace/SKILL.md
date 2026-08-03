---
name: notion-multi-workspace
description: Use when connecting, searching, reading, or updating content in more than one Notion workspace through the notion-multi-workspace remote MCP server.
---

# Notion Multi Workspace

Use the single remote MCP server as a router across OAuth-connected Notion workspaces.

## Workflow

1. Call `notion_list_workspaces` when the target workspace is unknown.
2. Call `notion_connect_workspace` when the user wants to attach another workspace, then present its one-time URL.
3. Call `notion_search` with explicit `connectionIds` when the user names a workspace. Omit it only when cross-workspace search is intended.
4. Preserve each result's `connectionId` when presenting or fetching it.
5. Call `notion_fetch` with an explicit `connectionId`; never infer a target from global mutable state.
6. Before using `notion_query` or `notion_mutate`, read [references/operations.md](references/operations.md) for required path identifiers and the binary-upload boundary.
7. Call `notion_query` for an allowlisted read operation that search/fetch does not cover. Always pass an explicit `connectionId` and one operation from the tool schema.
8. Call `notion_mutate` only after the requested target workspace and mutation are clear. Writes never fan out across workspaces.
9. Report per-workspace search errors without discarding successful results from other workspaces.

## Boundaries

- The six tool names stay fixed as workspace connections are added.
- `notion_query` supports public API reads; `notion_mutate` supports only its fixed operation allowlist.
- Treat every mutation as potentially destructive. Describe the selected workspace and intended change before invoking it when either is ambiguous.
- Binary file bytes cannot be sent through `notion_mutate`; use Notion's returned upload flow outside this connector or an external URL import.
- Never reveal OAuth tokens, Worker secrets, or encrypted database values.
- Ask the user to disambiguate when multiple workspaces return plausible matches.
