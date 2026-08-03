---
name: notion-multi-workspace
description: Use when connecting, searching, listing, or fetching content from more than one Notion workspace through the notion-multi-workspace remote MCP server.
---

# Notion Multi Workspace

Use the single remote MCP server as a router across OAuth-connected Notion workspaces.

## Workflow

1. Call `notion_list_workspaces` when the target workspace is unknown.
2. Call `notion_connect_workspace` when the user wants to attach another workspace, then present its one-time URL.
3. Call `notion_search` with explicit `connectionIds` when the user names a workspace. Omit it only when cross-workspace search is intended.
4. Preserve each result's `connectionId` when presenting or fetching it.
5. Call `notion_fetch` with an explicit `connectionId`; never infer a target from global mutable state.
6. Report per-workspace search errors without discarding successful results from other workspaces.

## Boundaries

- This version is read-only and exposes connect, list, search, and fetch tools only.
- Never reveal OAuth tokens, Worker secrets, or encrypted database values.
- Ask the user to disambiguate when multiple workspaces return plausible matches.
