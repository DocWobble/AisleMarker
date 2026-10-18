CREATE TABLE IF NOT EXISTS runtime_access (
 workspace_id TEXT PRIMARY KEY, session_hash TEXT UNIQUE, creation_hash TEXT UNIQUE, capability_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS runtime_admission (
 key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS runtime_maintenance (
 name TEXT PRIMARY KEY, completed_at INTEGER NOT NULL
);
