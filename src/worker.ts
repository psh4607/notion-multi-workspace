import { OAuthProvider } from "@cloudflare/workers-oauth-provider";
import { createMcpHandler } from "agents/mcp/server";

import { createNotionMcpServer } from "./remote/mcp-server.js";
import { oauthFlowHandler } from "./remote/oauth-flow.js";
import type { RemoteEnv } from "./remote/runtime-env.js";

type AuthenticatedExecutionContext = ExecutionContext & {
  props?: { userId?: unknown };
};

const mcpApiHandler = {
  async fetch(request, env, context) {
    const userId = (context as AuthenticatedExecutionContext).props?.userId;
    if (typeof userId !== "string" || !userId) {
      return new Response("Missing authenticated user", { status: 401 });
    }
    return createMcpHandler(
      () => createNotionMcpServer(env, userId, request.url),
      { route: "/mcp", legacy: "stateless" },
    )(request, env, context);
  },
} satisfies ExportedHandler<RemoteEnv> & { fetch: NonNullable<ExportedHandler<RemoteEnv>["fetch"]> };

export default new OAuthProvider<RemoteEnv>({
  apiRoute: "/mcp",
  apiHandler: mcpApiHandler,
  defaultHandler: oauthFlowHandler,
  authorizeEndpoint: "/authorize",
  tokenEndpoint: "/oauth/token",
  clientRegistrationEndpoint: "/oauth/register",
  scopesSupported: ["notion.read"],
  allowImplicitFlow: false,
  allowPlainPKCE: false,
  clientIdMetadataDocumentEnabled: true,
  resourceMetadata: {
    resource_name: "Notion Multi Workspace",
    scopes_supported: ["notion.read"],
  },
});
