import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { NOTION_TOOL_NAMES } from "../src/remote/mcp-server.js";

describe("remote plugin contract", () => {
  it("keeps one fixed tool set independent of workspace count", () => {
    expect(NOTION_TOOL_NAMES).toEqual([
      "notion_list_workspaces",
      "notion_connect_workspace",
      "notion_search",
      "notion_fetch",
    ]);
  });

  it("declares a remote OAuth MCP server", async () => {
    const config = JSON.parse(await readFile("plugin/.mcp.json", "utf8"));
    const server = config.mcpServers["notion-multi-workspace"];

    expect(server.command).toBeUndefined();
    expect(server.url).toMatch(/^https:\/\/.+\/mcp$/);
    expect(server.oauth_resource).toBe(server.url);
  });

  it("declares an installable local marketplace entry", async () => {
    const marketplace = JSON.parse(
      await readFile(".agents/plugins/marketplace.json", "utf8"),
    );
    expect(marketplace.plugins[0]).toMatchObject({
      name: "notion-multi-workspace",
      source: { source: "local", path: "./plugin" },
      policy: { installation: "AVAILABLE", authentication: "ON_USE" },
    });
  });
});
