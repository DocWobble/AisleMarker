-- Independent runtime core. No users, accounts, passwords or login tables.
CREATE TABLE IF NOT EXISTS runtime_workspaces (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 0,
  state_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS runtime_cache (
  key TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS runtime_cache_expiry ON runtime_cache(expires_at);
CREATE TABLE IF NOT EXISTS runtime_leases (
  key TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS runtime_provider_requests (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  operation TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  day TEXT NOT NULL,
  month TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('reserved','completed','possibly_consumed'))
);
CREATE INDEX IF NOT EXISTS runtime_request_day ON runtime_provider_requests(provider,day);
CREATE INDEX IF NOT EXISTS runtime_request_month ON runtime_provider_requests(provider,month);
CREATE TABLE IF NOT EXISTS runtime_snapshots (
  id TEXT PRIMARY KEY,
  operation TEXT NOT NULL,
  parameters_json TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  http_status INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS runtime_snapshot_expiry ON runtime_snapshots(expires_at);
CREATE TABLE IF NOT EXISTS runtime_operations (
  workspace_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  request_id TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('running','done','failed')),
  result_json TEXT,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY(workspace_id,operation,request_id)
);
CREATE TABLE IF NOT EXISTS runtime_lists (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  revision INTEGER NOT NULL DEFAULT 0,
  current_revision_id TEXT
);
CREATE TABLE IF NOT EXISTS runtime_revisions (
  id TEXT PRIMARY KEY,
  list_id TEXT NOT NULL,
  name TEXT NOT NULL,
  items_json TEXT NOT NULL,
  published_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS runtime_revision_expiry ON runtime_revisions(expires_at);
