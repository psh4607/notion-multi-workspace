import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("stdio MCP server exposes one fixed tool set for multiple workspaces", async () => {
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), "notion-multi-workspace-"));
  const configPath = path.join(tempDirectory, "workspaces.json");
  await writeFile(
    configPath,
    JSON.stringify({
      workspaces: [
        { alias: "dalpha", tokenEnv: "NOTION_DALPHA_TOKEN" },
        { alias: "personal", tokenEnv: "NOTION_PERSONAL_TOKEN" },
      ],
    }),
  );

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      process.env.NOTION_MULTI_WORKSPACE_SERVER ?? path.resolve("src/server.js"),
    ],
    cwd: process.cwd(),
    env: {
      PATH: process.env.PATH,
      NOTION_MULTI_WORKSPACE_CONFIG: configPath,
      NOTION_DALPHA_TOKEN: "test-dalpha-token",
      NOTION_PERSONAL_TOKEN: "test-personal-token",
    },
    stderr: "pipe",
  });
  const client = new Client({ name: "integration-test", version: "0.1.0" });

  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(
      tools.map(({ name }) => name),
      ["notion_list_workspaces", "notion_search", "notion_fetch"],
    );

    const result = await client.callTool({
      name: "notion_list_workspaces",
      arguments: {},
    });
    assert.deepEqual(result.structuredContent, {
      workspaces: [{ alias: "dalpha" }, { alias: "personal" }],
    });
    assert.doesNotMatch(JSON.stringify(result), /test-(dalpha|personal)-token/);
  } finally {
    await transport.close();
  }
});
