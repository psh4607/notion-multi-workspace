CREATE TABLE IF NOT EXISTS notion_connections (
  user_id TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  workspace_name TEXT,
  workspace_icon TEXT,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (user_id, connection_id)
);

CREATE INDEX IF NOT EXISTS notion_connections_user_workspace
  ON notion_connections (user_id, workspace_id);
