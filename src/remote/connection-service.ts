export type NotionAuthorization = {
  access_token: string;
  refresh_token: string | null;
  bot_id: string;
  workspace_id: string;
  workspace_name: string | null;
  workspace_icon: string | null;
};

export type ConnectionRecord = {
  userId: string;
  connectionId: string;
  workspaceId: string;
  workspaceName: string | null;
  workspaceIcon: string | null;
  encryptedAccessToken: string;
  encryptedRefreshToken: string | null;
};

export type PublicConnection = Pick<
  ConnectionRecord,
  "connectionId" | "workspaceId" | "workspaceName" | "workspaceIcon"
>;

export interface ConnectionRepository {
  upsert(record: ConnectionRecord): Promise<void>;
  listByUser(userId: string): Promise<ConnectionRecord[]>;
  findByUserAndConnection(
    userId: string,
    connectionId: string,
  ): Promise<ConnectionRecord | null>;
}

export interface TokenVault {
  encrypt(value: string): Promise<string>;
  decrypt(value: string): Promise<string>;
}

export class ConnectionService {
  constructor(
    private readonly repository: ConnectionRepository,
    private readonly vault: TokenVault,
  ) {}

  async saveAuthorization(
    userId: string,
    authorization: NotionAuthorization,
  ): Promise<void> {
    const [encryptedAccessToken, encryptedRefreshToken] = await Promise.all([
      this.vault.encrypt(authorization.access_token),
      authorization.refresh_token
        ? this.vault.encrypt(authorization.refresh_token)
        : Promise.resolve(null),
    ]);

    await this.repository.upsert({
      userId,
      connectionId: authorization.bot_id,
      workspaceId: authorization.workspace_id,
      workspaceName: authorization.workspace_name,
      workspaceIcon: authorization.workspace_icon,
      encryptedAccessToken,
      encryptedRefreshToken,
    });
  }

  async listConnections(userId: string): Promise<PublicConnection[]> {
    const records = await this.repository.listByUser(userId);
    return records.map(
      ({ connectionId, workspaceId, workspaceName, workspaceIcon }) => ({
        connectionId,
        workspaceId,
        workspaceName,
        workspaceIcon,
      }),
    );
  }

  async getAccessToken(userId: string, connectionId: string): Promise<string> {
    const record = await this.repository.findByUserAndConnection(
      userId,
      connectionId,
    );
    if (!record) {
      throw new Error(`Unknown Notion connection: ${connectionId}`);
    }
    return this.vault.decrypt(record.encryptedAccessToken);
  }
}
