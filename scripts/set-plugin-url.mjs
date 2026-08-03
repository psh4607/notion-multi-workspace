import { writeFile } from "node:fs/promises";

const rawUrl = process.argv[2];
if (!rawUrl) {
  console.error("Usage: npm run plugin:set-url -- https://your-worker.example.com/mcp");
  process.exit(1);
}

const url = new URL(rawUrl);
if (url.protocol !== "https:" || url.pathname !== "/mcp") {
  console.error("The MCP URL must use HTTPS and end with /mcp");
  process.exit(1);
}

const config = {
  mcpServers: {
    "notion-multi-workspace": {
      url: url.toString(),
      oauth_resource: url.toString(),
    },
  },
};

await writeFile("plugin/.mcp.json", `${JSON.stringify(config, null, 2)}\n`);
console.log(`Configured plugin MCP URL: ${url}`);
