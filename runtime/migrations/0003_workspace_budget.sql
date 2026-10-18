-- Existing counted attempts remain counted globally; no historical scope is invented.
ALTER TABLE runtime_provider_requests ADD COLUMN workspace_id TEXT;
CREATE INDEX IF NOT EXISTS runtime_request_workspace ON runtime_provider_requests(provider,workspace_id);
