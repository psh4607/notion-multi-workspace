import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

async function readKeychainToken(account) {
  try {
    const { stdout } = await execFileAsync("security", [
      "find-generic-password",
      "-s",
      "notion-multi-workspace",
      "-a",
      account,
      "-w",
    ]);
    return stdout.trim();
  } catch {
    throw new Error(
      `Missing Keychain credential for account ${account} and service notion-multi-workspace`,
    );
  }
}

export function loadWorkspaces(config, environment = process.env) {
  if (!Array.isArray(config?.workspaces) || config.workspaces.length === 0) {
    throw new Error("At least one Notion workspace must be configured");
  }

  const aliases = new Set();

  return config.workspaces.map((workspace) => {
    const alias = workspace?.alias?.trim();
    const tokenEnv = workspace?.tokenEnv?.trim();

    if (!alias || !tokenEnv) {
      throw new Error("Each workspace requires alias and tokenEnv");
    }
    if (aliases.has(alias)) {
      throw new Error(`Duplicate workspace alias: ${alias}`);
    }
    aliases.add(alias);

    const token = environment[tokenEnv];
    if (!token) {
      throw new Error(
        `Missing environment variable ${tokenEnv} for workspace ${alias}`,
      );
    }

    return { alias, tokenEnv, token };
  });
}

export async function loadWorkspacesFromFile({
  configPath = process.env.NOTION_MULTI_WORKSPACE_CONFIG ??
    path.join(os.homedir(), ".config", "notion-multi-workspace", "workspaces.json"),
  environment = process.env,
  credentialProvider = readKeychainToken,
} = {}) {
  const contents = await readFile(configPath, "utf8");
  const config = JSON.parse(contents);
  const keychainTokens = {};
  const keychainAccounts = new Map();

  const normalized = {
    workspaces: await Promise.all(
      (config.workspaces ?? []).map(async (workspace, index) => {
        if (!workspace.keychainAccount) {
          return workspace;
        }

        const tokenEnv = `__NOTION_KEYCHAIN_TOKEN_${index}`;
        keychainTokens[tokenEnv] = await credentialProvider(workspace.keychainAccount);
        keychainAccounts.set(workspace.alias, workspace.keychainAccount);
        return { alias: workspace.alias, tokenEnv };
      }),
    ),
  };

  return loadWorkspaces(normalized, { ...environment, ...keychainTokens }).map(
    (workspace) => {
      const keychainAccount = keychainAccounts.get(workspace.alias);
      return keychainAccount
        ? { alias: workspace.alias, keychainAccount, token: workspace.token }
        : workspace;
    },
  );
}
