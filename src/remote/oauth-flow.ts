import type {
  AuthRequest,
  ClientInfo,
  OAuthHelpers,
} from "@cloudflare/workers-oauth-provider";

import { ConnectionService, type NotionAuthorization } from "./connection-service.js";
import { D1ConnectionRepository } from "./d1-connection-repository.js";
import type { RemoteEnv } from "./runtime-env.js";
import { AesGcmTokenVault } from "./token-vault.js";

type PendingState =
  | { kind: "initial"; userId: string; oauthRequest: AuthRequest }
  | { kind: "additional"; userId: string };

const securityHeaders = {
  "content-security-policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};

function html(body: string, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
  return new Response(`<!doctype html><meta charset="utf-8">${body}`, {
    ...init,
    headers,
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function cookieValue(request: Request, name: string) {
  const cookie = request.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return null;
}

function notionAuthorizationUrl(request: Request, env: RemoteEnv, state: string) {
  const url = new URL("https://api.notion.com/v1/oauth/authorize");
  url.searchParams.set("client_id", env.NOTION_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("owner", "user");
  url.searchParams.set(
    "redirect_uri",
    new URL("/oauth/notion/callback", request.url).toString(),
  );
  url.searchParams.set("state", state);
  return url.toString();
}

function consentPage(request: Request, client: ClientInfo | null, csrf: string) {
  const url = new URL(request.url);
  const clientName = escapeHtml(client?.clientName ?? "Codex MCP client");
  return html(
    `<title>Connect Notion</title>
    <main style="max-width:36rem;margin:5rem auto;font:16px system-ui;line-height:1.5;padding:0 1rem">
      <h1>Connect Notion Multi Workspace</h1>
      <p><strong>${clientName}</strong> wants to use this Notion connector.</p>
      <p>It can read content and perform only the write actions you explicitly request in Codex.</p>
      <p>You will choose the first Notion workspace next. More workspaces can be attached later without adding more MCP tools.</p>
      <form method="post" action="/authorize?${escapeHtml(url.searchParams.toString())}">
        <input type="hidden" name="csrf_token" value="${escapeHtml(csrf)}">
        <button type="submit" style="padding:.7rem 1rem">Continue to Notion</button>
      </form>
    </main>`,
    {
      headers: {
        "set-cookie": `__Host-notion_mcp_csrf=${encodeURIComponent(csrf)}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=600`,
      },
    },
  );
}

async function startInitialAuthorization(request: Request, env: RemoteEnv) {
  const oauthRequest = await env.OAUTH_PROVIDER.parseAuthRequest(request);
  if (request.method === "GET") {
    const client = await env.OAUTH_PROVIDER.lookupClient(oauthRequest.clientId);
    return consentPage(request, client, crypto.randomUUID());
  }
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: { allow: "GET, POST" } });
  }
  const form = await request.formData();
  const csrfForm = String(form.get("csrf_token") ?? "");
  const csrfCookie = cookieValue(request, "__Host-notion_mcp_csrf");
  if (!csrfForm || !csrfCookie || csrfForm !== csrfCookie) {
    return new Response("Invalid or expired authorization request", { status: 400 });
  }
  const state = crypto.randomUUID();
  const pending: PendingState = {
    kind: "initial",
    userId: crypto.randomUUID(),
    oauthRequest,
  };
  await env.OAUTH_KV.put(`notion-state:${state}`, JSON.stringify(pending), {
    expirationTtl: 600,
  });
  return Response.redirect(notionAuthorizationUrl(request, env, state), 302);
}

async function exchangeNotionCode(
  request: Request,
  env: RemoteEnv,
  code: string,
): Promise<NotionAuthorization> {
  const response = await fetch("https://api.notion.com/v1/oauth/token", {
    method: "POST",
    headers: {
      authorization: `Basic ${btoa(`${env.NOTION_CLIENT_ID}:${env.NOTION_CLIENT_SECRET}`)}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      grant_type: "authorization_code",
      code,
      redirect_uri: new URL("/oauth/notion/callback", request.url).toString(),
    }),
  });
  if (!response.ok) {
    throw new Error(`Notion OAuth exchange failed (${response.status})`);
  }
  const value = await response.json<Partial<NotionAuthorization>>();
  if (!value.access_token || !value.bot_id || !value.workspace_id) {
    throw new Error("Notion OAuth response is missing required fields");
  }
  return {
    access_token: value.access_token,
    refresh_token: value.refresh_token ?? null,
    bot_id: value.bot_id,
    workspace_id: value.workspace_id,
    workspace_name: value.workspace_name ?? null,
    workspace_icon: value.workspace_icon ?? null,
  };
}

async function finishNotionAuthorization(request: Request, env: RemoteEnv) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  if (!state || !code) return new Response("Missing OAuth state or code", { status: 400 });
  const key = `notion-state:${state}`;
  const pending = await env.OAUTH_KV.get<PendingState>(key, "json");
  if (!pending) return new Response("Expired or already-used OAuth state", { status: 400 });
  await env.OAUTH_KV.delete(key);

  const authorization = await exchangeNotionCode(request, env, code);
  const connections = new ConnectionService(
    new D1ConnectionRepository(env.CONNECTIONS_DB),
    new AesGcmTokenVault(env.TOKEN_ENCRYPTION_KEY),
  );
  await connections.saveAuthorization(pending.userId, authorization);

  if (pending.kind === "additional") {
    return html(
      `<title>Workspace connected</title><main style="max-width:36rem;margin:5rem auto;font:16px system-ui"><h1>Workspace connected</h1><p>You can close this tab and use the new connection in Codex.</p></main>`,
    );
  }
  const { redirectTo } = await env.OAUTH_PROVIDER.completeAuthorization({
    request: pending.oauthRequest,
    userId: pending.userId,
    scope: pending.oauthRequest.scope,
    props: { userId: pending.userId },
    metadata: { notionWorkspaceId: authorization.workspace_id },
  });
  return Response.redirect(redirectTo, 302);
}

export const oauthFlowHandler = {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/authorize") {
        return await startInitialAuthorization(request, env);
      }
      if (url.pathname === "/oauth/notion/callback") {
        return await finishNotionAuthorization(request, env);
      }
      if (url.pathname === "/health") {
        return Response.json({ ok: true, service: "notion-multi-workspace" });
      }
      return new Response("Not Found", { status: 404 });
    } catch (error) {
      console.error("OAuth flow failed", error instanceof Error ? error.message : "unknown error");
      return new Response("Authorization failed. Please restart the connection flow.", {
        status: 500,
      });
    }
  },
} satisfies ExportedHandler<RemoteEnv> & { fetch: NonNullable<ExportedHandler<RemoteEnv>["fetch"]> };
