import assert from "node:assert/strict";
import test from "node:test";

import { createNotionTools } from "../src/tools.js";

const clientFactory = () => ({
  search: async () => ({ results: [] }),
  fetch: async () => ({ id: "unused" }),
});

test("keeps the MCP tool set constant as workspace count grows", () => {
  const oneWorkspace = createNotionTools({
    workspaces: [{ alias: "one", token: "secret-one", tokenEnv: "TOKEN_ONE" }],
    clientFactory,
  });
  const manyWorkspaces = createNotionTools({
    workspaces: Array.from({ length: 20 }, (_, index) => ({
      alias: `workspace-${index}`,
      token: `secret-${index}`,
      tokenEnv: `TOKEN_${index}`,
    })),
    clientFactory,
  });

  assert.deepEqual(Object.keys(oneWorkspace), [
    "list_workspaces",
    "search",
    "fetch",
  ]);
  assert.deepEqual(Object.keys(manyWorkspaces), Object.keys(oneWorkspace));
});

test("lists workspace aliases without exposing credentials", async () => {
  const tools = createNotionTools({
    workspaces: [
      { alias: "dalpha", token: "super-secret", tokenEnv: "NOTION_DALPHA_TOKEN" },
    ],
    clientFactory,
  });

  assert.deepEqual(await tools.list_workspaces(), {
    workspaces: [{ alias: "dalpha" }],
  });
});

test("searches selected workspaces and labels every result with its source", async () => {
  const calls = [];
  const tools = createNotionTools({
    workspaces: [
      { alias: "dalpha", token: "dalpha-token", tokenEnv: "DALPHA_TOKEN" },
      { alias: "personal", token: "personal-token", tokenEnv: "PERSONAL_TOKEN" },
    ],
    clientFactory: ({ auth }) => ({
      search: async ({ query }) => {
        calls.push({ auth, query });
        return { results: [{ id: `${auth}-page` }] };
      },
      fetch: async () => ({ id: "unused" }),
    }),
  });

  const result = await tools.search({
    query: "weekly",
    workspaceAliases: ["personal"],
  });

  assert.deepEqual(calls, [{ auth: "personal-token", query: "weekly" }]);
  assert.deepEqual(result, {
    results: [{ workspaceAlias: "personal", item: { id: "personal-token-page" } }],
    errors: [],
  });
});

test("fetch requires an explicit workspace and routes only to that connection", async () => {
  const calls = [];
  const tools = createNotionTools({
    workspaces: [
      { alias: "dalpha", token: "dalpha-token", tokenEnv: "DALPHA_TOKEN" },
      { alias: "personal", token: "personal-token", tokenEnv: "PERSONAL_TOKEN" },
    ],
    clientFactory: ({ auth }) => ({
      search: async () => ({ results: [] }),
      fetch: async ({ pageId }) => {
        calls.push({ auth, pageId });
        return { id: pageId, title: "Selected page" };
      },
    }),
  });

  await assert.rejects(
    () => tools.fetch({ pageId: "page-1" }),
    /workspaceAlias is required/,
  );

  assert.deepEqual(
    await tools.fetch({ workspaceAlias: "dalpha", pageId: "page-1" }),
    {
      workspaceAlias: "dalpha",
      item: { id: "page-1", title: "Selected page" },
    },
  );
  assert.deepEqual(calls, [{ auth: "dalpha-token", pageId: "page-1" }]);
});
