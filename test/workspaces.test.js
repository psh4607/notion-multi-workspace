import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { loadWorkspaces, loadWorkspacesFromFile } from "../src/workspaces.js";

test("loads any number of workspace connections from environment variable references", () => {
  const workspaces = loadWorkspaces(
    {
      workspaces: [
        { alias: "dalpha", tokenEnv: "NOTION_DALPHA_TOKEN" },
        { alias: "personal", tokenEnv: "NOTION_PERSONAL_TOKEN" },
      ],
    },
    {
      NOTION_DALPHA_TOKEN: "dalpha-secret",
      NOTION_PERSONAL_TOKEN: "personal-secret",
    },
  );

  assert.deepEqual(
    workspaces.map(({ alias, tokenEnv }) => ({ alias, tokenEnv })),
    [
      { alias: "dalpha", tokenEnv: "NOTION_DALPHA_TOKEN" },
      { alias: "personal", tokenEnv: "NOTION_PERSONAL_TOKEN" },
    ],
  );
  assert.equal(workspaces[0].token, "dalpha-secret");
  assert.equal(workspaces[1].token, "personal-secret");
});

test("rejects duplicate aliases and missing token environment variables", () => {
  assert.throws(
    () =>
      loadWorkspaces(
        {
          workspaces: [
            { alias: "same", tokenEnv: "TOKEN_ONE" },
            { alias: "same", tokenEnv: "TOKEN_TWO" },
          ],
        },
        { TOKEN_ONE: "one", TOKEN_TWO: "two" },
      ),
    /Duplicate workspace alias: same/,
  );

  assert.throws(
    () =>
      loadWorkspaces(
        { workspaces: [{ alias: "personal", tokenEnv: "MISSING_TOKEN" }] },
        {},
      ),
    /Missing environment variable MISSING_TOKEN for workspace personal/,
  );
});

test("resolves workspace tokens from Keychain accounts without storing secrets in config", async () => {
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), "notion-workspaces-"));
  const configPath = path.join(tempDirectory, "workspaces.json");
  await writeFile(
    configPath,
    JSON.stringify({
      workspaces: [
        { alias: "dalpha", keychainAccount: "dalpha" },
        { alias: "personal", keychainAccount: "personal" },
      ],
    }),
  );

  const requestedAccounts = [];
  const workspaces = await loadWorkspacesFromFile({
    configPath,
    credentialProvider: async (account) => {
      requestedAccounts.push(account);
      return `${account}-token`;
    },
  });

  assert.deepEqual(requestedAccounts, ["dalpha", "personal"]);
  assert.deepEqual(workspaces, [
    { alias: "dalpha", keychainAccount: "dalpha", token: "dalpha-token" },
    { alias: "personal", keychainAccount: "personal", token: "personal-token" },
  ]);
});
