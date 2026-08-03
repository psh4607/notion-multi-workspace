import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { ConnectionService } from "./connection-service.js";
import { D1ConnectionRepository } from "./d1-connection-repository.js";
import {
  executeNotionMutation,
  executeNotionQuery,
  fetchNotionPage,
  MUTATION_OPERATIONS,
  QUERY_OPERATIONS,
  searchNotion,
} from "./notion-api.js";
import type { RemoteEnv } from "./runtime-env.js";
import { AesGcmTokenVault } from "./token-vault.js";

export const NOTION_TOOL_NAMES = [
  "notion_list_workspaces",
  "notion_connect_workspace",
  "notion_search",
  "notion_fetch",
  "notion_query",
  "notion_mutate",
] as const;

function text(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
    structuredContent: value as Record<string, unknown>,
  };
}

function createConnectionService(env: RemoteEnv) {
  return new ConnectionService(
    new D1ConnectionRepository(env.CONNECTIONS_DB),
    new AesGcmTokenVault(env.TOKEN_ENCRYPTION_KEY),
  );
}

async function createConnectionUrl(
  env: RemoteEnv,
  userId: string,
  requestUrl: string,
) {
  const state = crypto.randomUUID();
  await env.OAUTH_KV.put(
    `notion-state:${state}`,
    JSON.stringify({ kind: "additional", userId }),
    { expirationTtl: 600 },
  );
  const callbackUrl = new URL("/oauth/notion/callback", requestUrl).toString();
  const url = new URL("https://api.notion.com/v1/oauth/authorize");
  url.searchParams.set("client_id", env.NOTION_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("owner", "user");
  url.searchParams.set("redirect_uri", callbackUrl);
  url.searchParams.set("state", state);
  return url.toString();
}

export function createNotionMcpServer(
  env: RemoteEnv,
  userId: string,
  requestUrl: string,
) {
  const server = new McpServer({
    name: "Notion Multi Workspace",
    version: "0.3.0",
  });
  const connections = createConnectionService(env);

  server.registerTool(
    NOTION_TOOL_NAMES[0],
    {
      description: "List every Notion workspace connection owned by this user.",
    },
    async () => text({ workspaces: await connections.listConnections(userId) }),
  );

  server.registerTool(
    NOTION_TOOL_NAMES[1],
    {
      description:
        "Create a one-time Notion OAuth URL for connecting one more workspace. The URL expires in 10 minutes.",
    },
    async () =>
      text({
        url: await createConnectionUrl(env, userId, requestUrl),
        expiresInSeconds: 600,
      }),
  );

  server.registerTool(
    NOTION_TOOL_NAMES[2],
    {
      description:
        "Search all connected Notion workspaces, or only selected connection IDs.",
      inputSchema: z.object({
        query: z.string().min(1),
        connectionIds: z.array(z.string()).optional(),
      }),
    },
    async ({ query, connectionIds }) => {
      const all = await connections.listConnections(userId);
      const selected = connectionIds?.length
        ? connectionIds.map((connectionId) => {
            const connection = all.find((item) => item.connectionId === connectionId);
            if (!connection) throw new Error(`Unknown connection: ${connectionId}`);
            return connection;
          })
        : all;
      const settled = await Promise.allSettled(
        selected.map(async (connection) => ({
          connection,
          response: await searchNotion(
            await connections.getAccessToken(userId, connection.connectionId),
            query,
          ),
        })),
      );
      const results: unknown[] = [];
      const errors: unknown[] = [];
      settled.forEach((outcome, index) => {
        const connection = selected[index];
        if (outcome.status === "rejected") {
          errors.push({
            connectionId: connection.connectionId,
            workspaceName: connection.workspaceName,
            message: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason),
          });
          return;
        }
        for (const item of outcome.value.response.results ?? []) {
          results.push({
            connectionId: connection.connectionId,
            workspaceName: connection.workspaceName,
            item,
          });
        }
      });
      return text({ results, errors });
    },
  );

  server.registerTool(
    NOTION_TOOL_NAMES[3],
    {
      description: "Fetch a Notion page and its first 100 child blocks.",
      inputSchema: z.object({
        connectionId: z.string().min(1),
        pageId: z.string().min(1),
      }),
    },
    async ({ connectionId, pageId }) => {
      const accessToken = await connections.getAccessToken(userId, connectionId);
      return text({
        connectionId,
        item: await fetchNotionPage(accessToken, pageId),
      });
    },
  );

  server.registerTool(
    NOTION_TOOL_NAMES[4],
    {
      description:
        `Run one read-only Notion API operation against one explicit workspace connection. Supported operations: ${QUERY_OPERATIONS.join(", ")}. Pass endpoint parameters in the parameters object.`,
      inputSchema: z.object({
        connectionId: z.string().min(1),
        operation: z.enum(QUERY_OPERATIONS),
        parameters: z.record(z.string(), z.unknown()).default({}),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ connectionId, operation, parameters }) => {
      const accessToken = await connections.getAccessToken(userId, connectionId);
      return text({
        connectionId,
        operation,
        result: await executeNotionQuery(accessToken, operation, parameters),
      });
    },
  );

  server.registerTool(
    NOTION_TOOL_NAMES[5],
    {
      description:
        `Run one allowlisted Notion write operation against one explicit workspace connection. Supported operations: ${MUTATION_OPERATIONS.join(", ")}. Pass endpoint parameters in the parameters object.`,
      inputSchema: z.object({
        connectionId: z.string().min(1),
        operation: z.enum(MUTATION_OPERATIONS),
        parameters: z.record(z.string(), z.unknown()).default({}),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ connectionId, operation, parameters }) => {
      const accessToken = await connections.getAccessToken(userId, connectionId);
      return text({
        connectionId,
        operation,
        result: await executeNotionMutation(accessToken, operation, parameters),
      });
    },
  );

  return server;
}
