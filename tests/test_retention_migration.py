"""Dry-run the production retention transformation and guarded rollback."""
import json
import sqlite3
from pathlib import Path


def test_retention_up_and_down_preserve_content_and_source_time(monkeypatch):
    root = Path(__file__).parents[1]
    monkeypatch.syspath_prepend(str(root/'scripts'))
    from retention_24h import metadata_queries, rollback

    db = sqlite3.connect(':memory:')
    db.row_factory = sqlite3.Row
    for path in sorted((root/'runtime/migrations').glob('*.sql')):
        db.executescript(path.read_text())
    fetched = 1_000_000
    now = fetched + 1000
    old = fetched + 3_600_000
    day = fetched + 86_400_000
    p = {'ref':'test_reference_01','asin':'B000000001','fetchedAt':fetched,'expiresAt':old,'title':'TEST FIXTURE unchanged','price':0}
    state = {'products':{p['ref']:p},'draft':[p['ref']],'label':'TEST FIXTURE list','batches':[],'activeList':'test_list'}
    db.execute('INSERT INTO runtime_workspaces(id,state_json,updated_at) VALUES (?,?,?)',('test_workspace',json.dumps(state),fetched))
    db.execute('INSERT INTO runtime_cache VALUES (?,?,?)',('test_cache',json.dumps({'products':[p]}),old))
    db.execute('INSERT INTO runtime_snapshots VALUES (?,?,?,?,?,?,?)',('test_snapshot','amazon','{}','{}',200,fetched,old))
    db.execute('INSERT INTO runtime_access VALUES (?,?,?,?,?,?)',('test_workspace','session','creation','cap',fetched-10,day-10))
    db.execute('INSERT INTO runtime_lists VALUES (?,?,?,?,?)',('test_list','test_workspace','test_slug',1,'test_revision'))
    db.execute('INSERT INTO runtime_revisions VALUES (?,?,?,?,?,?)',('test_revision','test_list','TEST FIXTURE list',json.dumps([p]),fetched+10,old))
    db.execute('INSERT INTO runtime_cache VALUES (?,?,?)',('expired','{"products":[]}',now-1))
    groups = [[dict(row) for row in db.execute(sql)] for sql in metadata_queries(now)]
    down = rollback(groups)
    db.executescript((root/'docs/migrations/retention-24h.sql').read_text().replace(':now',str(now)))
    current = json.loads(db.execute('SELECT state_json FROM runtime_workspaces').fetchone()[0])
    assert current['products'][p['ref']] == {**p,'expiresAt':day}
    assert current['draft'] == state['draft']
    assert db.execute('SELECT expires_at FROM runtime_cache WHERE key="test_cache"').fetchone()[0] == day
    assert db.execute('SELECT expires_at FROM runtime_revisions').fetchone()[0] == day-10
    assert json.loads(db.execute('SELECT items_json FROM runtime_revisions').fetchone()[0])[0]['expiresAt'] == day
    assert db.execute('SELECT expires_at FROM runtime_cache WHERE key="expired"').fetchone()[0] == now-1
    db.executescript('\n'.join(down))
    assert json.loads(db.execute('SELECT state_json FROM runtime_workspaces').fetchone()[0]) == state
    assert json.loads(db.execute('SELECT items_json FROM runtime_revisions').fetchone()[0]) == [p]
    assert db.execute('SELECT expires_at FROM runtime_revisions').fetchone()[0] == old
    assert db.execute('SELECT expires_at FROM runtime_cache WHERE key="test_cache"').fetchone()[0] == old
    assert db.execute('SELECT expires_at FROM runtime_snapshots').fetchone()[0] == old
