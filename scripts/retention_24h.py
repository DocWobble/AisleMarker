"""Backfill retained source deadlines, with a metadata-only guarded rollback."""
import argparse
import asyncio
import json
import time

from cloudflare_runtime import ROOT, CloudflarePlugin

DAY = 86_400_000


def metadata_queries(now):
    return [
        f"SELECT c.key AS pk,c.expires_at,min(json_extract(p.value,'$.fetchedAt')+{DAY}) AS expected,json_group_array(json_object('key',p.key,'expiry',json_extract(p.value,'$.expiresAt'))) AS deadlines FROM runtime_cache c,json_each(c.payload_json,'$.products') p WHERE c.expires_at>{now} GROUP BY c.key",
        f"SELECT w.id AS pk,w.version,json_group_array(json_object('key',p.key,'expiry',json_extract(p.value,'$.expiresAt'))) AS deadlines FROM runtime_workspaces w,json_each(w.state_json,'$.products') p WHERE EXISTS(SELECT 1 FROM json_each(w.state_json,'$.products') q WHERE json_extract(q.value,'$.expiresAt')>{now}) GROUP BY w.id",
        f"SELECT id AS pk,expires_at,created_at+{DAY} AS expected FROM runtime_snapshots WHERE expires_at>{now}",
        f"SELECT r.id AS pk,r.expires_at,min(r.published_at+{DAY},min(json_extract(p.value,'$.fetchedAt')+{DAY}),a.expires_at) AS expected,json_group_array(json_object('key',p.key,'expiry',json_extract(p.value,'$.expiresAt'))) AS deadlines FROM runtime_revisions r JOIN runtime_lists l ON l.id=r.list_id JOIN runtime_access a ON a.workspace_id=l.workspace_id,json_each(r.items_json) p WHERE r.expires_at>{now} AND a.expires_at>{now} GROUP BY r.id",
    ]


def quote(value):
    return "'" + str(value).replace("'", "''") + "'"


def rollback(groups):
    statements = []
    specs = [('runtime_cache', 'key', 'payload_json', '$.products'),
             ('runtime_workspaces', 'id', 'state_json', '$.products'),
             ('runtime_snapshots', 'id', None, None),
             ('runtime_revisions', 'id', 'items_json', '$')]
    for (table, pk, column, prefix), rows in zip(specs, groups, strict=True):
        for row in rows:
            fields = []
            if column:
                arguments = []
                for deadline in json.loads(row['deadlines']):
                    key = deadline['key']
                    path = f'{prefix}[{key}].expiresAt' if isinstance(key, int) else f'{prefix}.{json.dumps(key)}.expiresAt'
                    arguments.extend([quote(path), str(int(deadline['expiry']))])
                fields.append(f'{column}=json_set({column},'+','.join(arguments)+')')
            if table == 'runtime_workspaces':
                fields.append('version=version+1')
                guard = f"version={int(row['version'])+1}"
            else:
                fields.append(f"expires_at={int(row['expires_at'])}")
                guard = f"expires_at={int(row['expected'])}"
            statements.append(f'UPDATE {table} SET '+','.join(fields)+f' WHERE {pk}={quote(row["pk"])} AND {guard};')
    return statements


async def run(apply):
    now = int(time.time()*1000)
    config = json.loads((ROOT/'deploy/runtime/config.json').read_text())
    path = f'/accounts/{config["account_id"]}/d1/database/{config["database_id"]}/query'
    async with CloudflarePlugin() as plugin:
        await plugin.call('search', {'code': "async()=>Object.keys(spec.paths).filter(p=>p.includes('/d1/database/{database_id}/query'))"})
        async def query(sql):
            code = 'async()=>{const r=await cloudflare.request({method:"POST",path:'+json.dumps(path)+',body:{sql:'+json.dumps(sql)+'}});return {success:r.success,result:r.result};}'
            result = await plugin.call('execute', {'account_id': config['account_id'], 'code': code})
            if not result.get('success') or any(not r.get('success') for r in result.get('result', [])):
                raise RuntimeError('Retention query failed')
            return result['result']
        before = await query(';'.join(metadata_queries(now)))
        groups = [r['results'] for r in before]
        down = rollback(groups)
        target = ROOT/'operator-reports/retention-24h-rollback.sql'
        target.parent.mkdir(exist_ok=True)
        target.write_text('\n'.join(down)+'\n')
        target.chmod(0o600)
        report = {'mode':'apply' if apply else 'dry-run', 'captured_at_ms':now,
                  'active_rows':dict(zip(['cache','workspaces','snapshots','revisions'], map(len, groups), strict=True)),
                  'rollback_statements':len(down), 'rollback_file':str(target.relative_to(ROOT))}
        if apply:
            sql = (ROOT/'docs/migrations/retention-24h.sql').read_text().replace(':now', str(now))
            result = await query(sql)
            report['changes'] = [r['meta']['changes'] for r in result]
        (ROOT/'docs/retention-24h-evidence.json').write_text(json.dumps(report,indent=2)+'\n')
        print(json.dumps(report,indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true')
    asyncio.run(run(parser.parse_args().apply))
