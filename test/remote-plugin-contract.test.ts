import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import {
  createNotionMcpServer,
  NOTION_TOOL_NAMES,
} from "../src/remote/mcp-server.js";
import type { RemoteEnv } from "../src/remote/runtime-env.js";

describe("remote plugin contract", () => {
  it("keeps one fixed tool set independent of workspace count", () => {
    expect(NOTION_TOOL_NAMES).toEqual([
      "notion_list_workspaces",
      "notion_connect_workspace",
      "notion_search",
      "notion_fetch",
      "notion_query",
      "notion_mutate",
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

  it("advertises both read and user-invoked write capabilities", async () => {
    const manifest = JSON.parse(
      await readFile("plugin/.codex-plugin/plugin.json", "utf8"),
    );

    expect(manifest.version).toBe("0.3.0");
    expect(manifest.interface.capabilities).toEqual(["Read", "Write"]);
    expect(manifest.interface.longDescription).not.toContain("read-only");
  });

  it("requires one explicit connection for query and mutation tools", () => {
    const server = createNotionMcpServer(
      {
        CONNECTIONS_DB: {} as D1Database,
        OAUTH_KV: {} as KVNamespace,
        OAUTH_PROVIDER: {} as RemoteEnv["OAUTH_PROVIDER"],
        NOTION_CLIENT_ID: "client-id",
        NOTION_CLIENT_SECRET: "client-secret",
        TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
      },
      "user-a",
      "https://example.com/mcp",
    );

    for (const toolName of ["notion_query", "notion_mutate"]) {
      const schema = server.toolInputSchemaJson(toolName);
      expect(schema).toMatchObject({
        type: "object",
        required: expect.arrayContaining(["connectionId", "operation"]),
        properties: {
          connectionId: { type: "string", minLength: 1 },
          operation: { type: "string" },
          parameters: { type: "object" },
        },
      });
    }
  });
});
