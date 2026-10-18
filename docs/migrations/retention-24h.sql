UPDATE runtime_cache SET
 payload_json=json_set(payload_json,'$.products',json((SELECT json_group_array(json_set(value,'$.expiresAt',json_extract(value,'$.fetchedAt')+86400000)) FROM json_each(runtime_cache.payload_json,'$.products')))),
 expires_at=(SELECT min(json_extract(value,'$.fetchedAt')+86400000) FROM json_each(runtime_cache.payload_json,'$.products'))
 WHERE expires_at>:now AND json_array_length(payload_json,'$.products')>0;
UPDATE runtime_workspaces SET
 state_json=json_set(state_json,'$.products',json((SELECT json_group_object(key,CASE WHEN json_extract(value,'$.expiresAt')>:now THEN json_set(value,'$.expiresAt',json_extract(value,'$.fetchedAt')+86400000) ELSE json(value) END) FROM json_each(runtime_workspaces.state_json,'$.products')))),version=version+1
 WHERE EXISTS(SELECT 1 FROM json_each(state_json,'$.products') WHERE json_extract(value,'$.expiresAt')>:now);
UPDATE runtime_snapshots SET expires_at=created_at+86400000 WHERE expires_at>:now;
UPDATE runtime_revisions SET
 items_json=(SELECT json_group_array(json_set(value,'$.expiresAt',json_extract(value,'$.fetchedAt')+86400000)) FROM json_each(runtime_revisions.items_json)),
 expires_at=min(published_at+86400000,(SELECT min(json_extract(value,'$.fetchedAt')+86400000) FROM json_each(runtime_revisions.items_json)),(SELECT a.expires_at FROM runtime_lists l JOIN runtime_access a ON a.workspace_id=l.workspace_id WHERE l.id=runtime_revisions.list_id))
 WHERE expires_at>:now AND json_array_length(items_json)>0
 AND EXISTS(SELECT 1 FROM runtime_lists l JOIN runtime_access a ON a.workspace_id=l.workspace_id WHERE l.id=runtime_revisions.list_id AND a.expires_at>:now);
