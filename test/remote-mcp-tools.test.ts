import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createNotionMcpServer } from "../src/remote/mcp-server.js";
import type { RemoteEnv } from "../src/remote/runtime-env.js";
import { AesGcmTokenVault } from "../src/remote/token-vault.js";

describe("remote MCP tools", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    {
      label: "read",
      toolName: "notion_query",
      operation: "retrieve_page",
      parameters: { page_id: "page-a" },
      method: "GET",
      body: undefined,
    },
    {
      label: "write",
      toolName: "notion_mutate",
      operation: "update_page",
      parameters: { page_id: "page-a", archived: true },
      method: "PATCH",
      body: { archived: true },
    },
  ])(
    "executes a $label operation with only the selected connection token",
    async ({ toolName, operation, parameters, method, body }) => {
      const key = Buffer.alloc(32, 3).toString("base64");
      const encryptedAccessToken = await new AesGcmTokenVault(key).encrypt(
        "workspace-a-token",
      );
      const row = {
        user_id: "user-a",
        connection_id: "connection-a",
        workspace_id: "workspace-a",
        workspace_name: "Workspace A",
        workspace_icon: null,
        encrypted_access_token: encryptedAccessToken,
        encrypted_refresh_token: null,
      };
      const statement = {
        bind: vi.fn(),
        first: vi.fn().mockResolvedValue(row),
      };
      statement.bind.mockReturnValue(statement);
      const database: Partial<D1Database> = {
        prepare: vi.fn().mockReturnValue(statement) as D1Database["prepare"],
      };
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ object: "page", id: "page-a" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
      vi.stubGlobal("fetch", fetchMock);
      const server = createNotionMcpServer(
        {
          CONNECTIONS_DB: database as D1Database,
          OAUTH_KV: {} as KVNamespace,
          OAUTH_PROVIDER: {} as RemoteEnv["OAUTH_PROVIDER"],
          NOTION_CLIENT_ID: "client-id",
          NOTION_CLIENT_SECRET: "client-secret",
          TOKEN_ENCRYPTION_KEY: key,
        },
        "user-a",
        "https://example.com/mcp",
      );
      const client = new Client({ name: "test-client", version: "1.0.0" });
      const [clientTransport, serverTransport] =
        InMemoryTransport.createLinkedPair();

      await server.connect(serverTransport);
      await client.connect(clientTransport);
      const result = await client.callTool({
        name: toolName,
        arguments: {
          connectionId: "connection-a",
          operation,
          parameters,
        },
      });

      expect(result.structuredContent).toEqual({
        connectionId: "connection-a",
        operation,
        result: { object: "page", id: "page-a" },
      });
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(init.method).toBe(method);
      expect(init.body ? JSON.parse(String(init.body)) : undefined).toEqual(body);
      expect(new Headers(init.headers).get("authorization")).toBe(
        "Bearer workspace-a-token",
      );
      expect(JSON.stringify(result)).not.toContain("workspace-a-token");

      await client.close();
      await server.close();
    },
  );
});
