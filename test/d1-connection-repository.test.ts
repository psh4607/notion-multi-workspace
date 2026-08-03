import { describe, expect, it } from "vitest";

import { D1ConnectionRepository } from "../src/remote/d1-connection-repository.js";

function fakeDatabase(result: unknown = null) {
  const calls: Array<{ sql: string; bindings: unknown[]; method: string }> = [];
  const database = {
    prepare(sql: string) {
      let bindings: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) {
          bindings = values;
          return statement;
        },
        async run() {
          calls.push({ sql, bindings, method: "run" });
          return { success: true };
        },
        async all() {
          calls.push({ sql, bindings, method: "all" });
          return { results: result ?? [] };
        },
        async first() {
          calls.push({ sql, bindings, method: "first" });
          return result;
        },
      };
      return statement;
    },
  };
  return { database, calls };
}

describe("D1ConnectionRepository", () => {
  it("scopes token lookup by both user and connection", async () => {
    const { database, calls } = fakeDatabase(null);
    const repository = new D1ConnectionRepository(database as unknown as D1Database);

    await repository.findByUserAndConnection("user-a", "bot-1");

    expect(calls).toHaveLength(1);
    expect(calls[0].sql).toMatch(/user_id = \? AND connection_id = \?/);
    expect(calls[0].bindings).toEqual(["user-a", "bot-1"]);
  });

  it("stores separate bot authorizations with a composite conflict key", async () => {
    const { database, calls } = fakeDatabase();
    const repository = new D1ConnectionRepository(database as unknown as D1Database);

    await repository.upsert({
      userId: "user-a",
      connectionId: "bot-1",
      workspaceId: "workspace-1",
      workspaceName: "Team",
      workspaceIcon: null,
      encryptedAccessToken: "encrypted",
      encryptedRefreshToken: null,
    });

    expect(calls[0].sql).toMatch(/ON CONFLICT\(user_id, connection_id\)/);
    expect(calls[0].bindings.slice(0, 2)).toEqual(["user-a", "bot-1"]);
  });
});
