import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import { createNotionClient } from "./notion-client.js";
import { createNotionTools } from "./tools.js";
import { loadWorkspacesFromFile } from "./workspaces.js";

function asToolResult(value) {
  return {
    content: [{ type: "text", text: JSON.stringify(value) }],
    structuredContent: value,
  };
}

export function createServer({ workspaces, clientFactory = createNotionClient }) {
  const tools = createNotionTools({ workspaces, clientFactory });
  const server = new McpServer({
    name: "notion-multi-workspace",
    version: "0.1.0",
  });

  server.registerTool(
    "notion_list_workspaces",
    {
      description: "List configured Notion workspace aliases without exposing credentials.",
      inputSchema: {},
    },
    async () => asToolResult(await tools.list_workspaces()),
  );

  server.registerTool(
    "notion_search",
    {
      description:
        "Search one or more configured Notion workspaces. Omitting workspaceAliases searches all workspaces.",
      inputSchema: {
        query: z.string().min(1),
        workspaceAliases: z.array(z.string().min(1)).min(1).optional(),
      },
    },
    async (input) => asToolResult(await tools.search(input)),
  );

  server.registerTool(
    "notion_fetch",
    {
      description:
        "Fetch one Notion page and its first 100 child blocks from an explicitly selected workspace.",
      inputSchema: {
        workspaceAlias: z.string().min(1),
        pageId: z.string().min(1),
      },
    },
    async (input) => asToolResult(await tools.fetch(input)),
  );

  return server;
}

async function main() {
  const workspaces = await loadWorkspacesFromFile();
  const server = createServer({ workspaces });
  await server.connect(new StdioServerTransport());
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
