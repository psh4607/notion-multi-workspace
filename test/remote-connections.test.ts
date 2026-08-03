import { describe, expect, it } from "vitest";

import {
  ConnectionService,
  type ConnectionRecord,
  type ConnectionRepository,
  type TokenVault,
} from "../src/remote/connection-service";

class MemoryConnectionRepository implements ConnectionRepository {
  readonly records: ConnectionRecord[] = [];

  async upsert(record: ConnectionRecord): Promise<void> {
    const index = this.records.findIndex(
      (candidate) =>
        candidate.userId === record.userId &&
        candidate.connectionId === record.connectionId,
    );
    if (index >= 0) this.records[index] = record;
    else this.records.push(record);
  }

  async listByUser(userId: string): Promise<ConnectionRecord[]> {
    return this.records.filter((record) => record.userId === userId);
  }

  async findByUserAndConnection(
    userId: string,
    connectionId: string,
  ): Promise<ConnectionRecord | null> {
    return (
      this.records.find(
        (record) =>
          record.userId === userId && record.connectionId === connectionId,
      ) ?? null
    );
  }
}

const vault: TokenVault = {
  encrypt: async (value) => `encrypted:${value}`,
  decrypt: async (value) => value.replace(/^encrypted:/, ""),
};

function oauthGrant(botId: string, accessToken: string) {
  return {
    access_token: accessToken,
    refresh_token: `${accessToken}-refresh`,
    bot_id: botId,
    workspace_id: "shared-workspace-id",
    workspace_name: "Shared workspace",
    workspace_icon: null,
  };
}

describe("ConnectionService", () => {
  it("preserves multiple authorizations in the same workspace by bot id", async () => {
    const repository = new MemoryConnectionRepository();
    const service = new ConnectionService(repository, vault);

    await service.saveAuthorization("user-a", oauthGrant("bot-1", "token-1"));
    await service.saveAuthorization("user-a", oauthGrant("bot-2", "token-2"));

    expect(await service.listConnections("user-a")).toEqual([
      {
        connectionId: "bot-1",
        workspaceId: "shared-workspace-id",
        workspaceName: "Shared workspace",
        workspaceIcon: null,
      },
      {
        connectionId: "bot-2",
        workspaceId: "shared-workspace-id",
        workspaceName: "Shared workspace",
        workspaceIcon: null,
      },
    ]);
  });

  it("never returns or decrypts another user's connection", async () => {
    const repository = new MemoryConnectionRepository();
    const service = new ConnectionService(repository, vault);
    await service.saveAuthorization("user-a", oauthGrant("bot-a", "token-a"));
    await service.saveAuthorization("user-b", oauthGrant("bot-b", "token-b"));

    await expect(service.getAccessToken("user-a", "bot-b")).rejects.toThrow(
      "Unknown Notion connection: bot-b",
    );
    await expect(service.getAccessToken("user-a", "bot-a")).resolves.toBe(
      "token-a",
    );
  });
});
