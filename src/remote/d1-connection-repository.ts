import type {
  ConnectionRecord,
  ConnectionRepository,
} from "./connection-service.js";

type ConnectionRow = {
  user_id: string;
  connection_id: string;
  workspace_id: string;
  workspace_name: string | null;
  workspace_icon: string | null;
  encrypted_access_token: string;
  encrypted_refresh_token: string | null;
};

function fromRow(row: ConnectionRow): ConnectionRecord {
  return {
    userId: row.user_id,
    connectionId: row.connection_id,
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
    workspaceIcon: row.workspace_icon,
    encryptedAccessToken: row.encrypted_access_token,
    encryptedRefreshToken: row.encrypted_refresh_token,
  };
}

const SELECT_FIELDS = `
  user_id, connection_id, workspace_id, workspace_name, workspace_icon,
  encrypted_access_token, encrypted_refresh_token
`;

export class D1ConnectionRepository implements ConnectionRepository {
  constructor(private readonly database: D1Database) {}

  async upsert(record: ConnectionRecord): Promise<void> {
    await this.database
      .prepare(
        `INSERT INTO notion_connections (
          user_id, connection_id, workspace_id, workspace_name, workspace_icon,
          encrypted_access_token, encrypted_refresh_token, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, unixepoch())
        ON CONFLICT(user_id, connection_id) DO UPDATE SET
          workspace_id = excluded.workspace_id,
          workspace_name = excluded.workspace_name,
          workspace_icon = excluded.workspace_icon,
          encrypted_access_token = excluded.encrypted_access_token,
          encrypted_refresh_token = excluded.encrypted_refresh_token,
          updated_at = unixepoch()` ,
      )
      .bind(
        record.userId,
        record.connectionId,
        record.workspaceId,
        record.workspaceName,
        record.workspaceIcon,
        record.encryptedAccessToken,
        record.encryptedRefreshToken,
      )
      .run();
  }

  async listByUser(userId: string): Promise<ConnectionRecord[]> {
    const result = await this.database
      .prepare(
        `SELECT ${SELECT_FIELDS}
         FROM notion_connections
         WHERE user_id = ?
         ORDER BY workspace_name COLLATE NOCASE, connection_id`,
      )
      .bind(userId)
      .all<ConnectionRow>();
    return (result.results ?? []).map(fromRow);
  }

  async findByUserAndConnection(
    userId: string,
    connectionId: string,
  ): Promise<ConnectionRecord | null> {
    const row = await this.database
      .prepare(
        `SELECT ${SELECT_FIELDS}
         FROM notion_connections
         WHERE user_id = ? AND connection_id = ?`,
      )
      .bind(userId, connectionId)
      .first<ConnectionRow>();
    return row ? fromRow(row) : null;
  }
}
