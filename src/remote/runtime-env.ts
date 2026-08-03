import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";

export type RemoteEnv = Env & {
  OAUTH_PROVIDER: OAuthHelpers;
  NOTION_CLIENT_ID: string;
  NOTION_CLIENT_SECRET: string;
  TOKEN_ENCRYPTION_KEY: string;
};
