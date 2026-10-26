// Restored-persistence rehearsal of the current provider-neutral core. All data is synthetic.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const root = resolve(import.meta.dirname, '../..');
const runtime = resolve(root, 'runtime');
const migrationsDir = resolve(runtime, 'migrations');
const subject = 'TEST_FIXTURE_OAUTH_SUBJECT';
const hostSession = 'TEST_FIXTURE_HOST_SESSION';
const sessionSecret = 'TEST_FIXTURE_SESSION_SECRET_32_BYTES';
const providerSecret = 'TEST_FIXTURE_PRIVATE_PROVIDER_SECRET';
const baseNow = Date.UTC(2026, 9, 26, 12);
const sourceExpiry = baseNow + 20 * 60_000;
const workspaceExpiry = baseNow + 30 * 60_000;
const workspaceId = 'workspace_legacy_recovery_01';
const draftRefs = ['product_legacy_second', 'product_legacy_first'];
const batchRefs = ['product_legacy_first', 'product_legacy_second'];
const checks: string[] = [];
let assertions = 0;
let outboundAttempts = 0;
let mf: Miniflare | undefined;

const equal = (actual: unknown, expected: unknown, note: string) => {
  assert.equal(actual, expected, note); assertions++;
};
const deep = (actual: unknown, expected: unknown, note: string) => {
  assert.deepEqual(actual, expected, note); assertions++;
};
const ok = (condition: unknown, note: string) => { assert.ok(condition, note); assertions++; };
const pass = (label: string) => checks.push(label);
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
const json = (value: unknown) => JSON.stringify(value);

function legacyProduct(ref: string, asin: string, title: string) {
  return {
    ref, expiresAt: sourceExpiry, asin, marketplace: 'US' as const,
    title, description: 'TEST FIXTURE original legacy description',
    price: asin.endsWith('1') ? 19.95 : 29.95, rating: 4.4, reviewCount: 18, currency: 'USD' as const,
    imageUrl: null, prime: false, sponsored: false, position: asin.endsWith('1') ? 1 : 2,
    sourceData: { amazon_fresh: true, snap_ebt_eligible: false }, details: {}, warnings: [],
    fetchedAt: baseNow - 10_000,
  };
}

function workerEntrySource() {
  const imports = (path: string) => JSON.stringify(resolve(runtime, path));
  return `
import { CoreStore } from ${imports('src/core/store.ts')};
import { CatalogEngine } from ${imports('src/core/catalog-engine.ts')};
import { CatalogCore } from ${imports('src/core/service.ts')};
import { ProviderRegistry } from ${imports('src/providers/registry.ts')};
import { settings } from ${imports('src/core/model.ts')};
import { LegacyAdmissionCore, oauthAssociation } from ${imports('src/worker/legacy-admission.ts')};
import { Access } from ${imports('src/worker/access.ts')};
import { LocalWorkspaceOperations } from ${imports('src/core/local-workspace.ts')};

let providerDispatches = 0;
let processInstance;
const reply = (value, status = 200) => new Response(JSON.stringify(value), {status, headers:{'content-type':'application/json'}});
function make(env, now) {
  const store = new CoreStore(env.DB);
  const config = settings({apiKey:env.TEST_PROVIDER_SECRET, liveRequests:false, dailyCap:20, monthlyCap:20,
    lifetimeCap:40, workspaceCap:10, ttlMs:86_400_000, timeoutMs:1000, baseUrl:'https://aislemarker.xyz'});
  const registry = new ProviderRegistry([]);
  const clock = () => now;
  const engine = new CatalogEngine(store, registry, config, clock, async () => {
    providerDispatches++;
    return new Response('TEST FIXTURE provider dispatch blocked', {status:599});
  });
  const signer = new Access(engine, env.SESSION_SECRET);
  return {store, config, registry, clock, engine, signer};
}
async function bind(env, now, parts) {
  const association = await oauthAssociation(parts.signer, env.OAUTH_SUBJECT, env.HOST_SESSION);
  const bridge = new LegacyAdmissionCore(parts.engine, association, [env.TEST_PROVIDER_SECRET]);
  const access = new Access(bridge, env.SESSION_SECRET, 'TEST_FIXTURE_CALLER', true,
    {namespace:'v4', role:'oauth', principal:env.OAUTH_SUBJECT});
  const resolved = await access.resolve({'openai/session':env.HOST_SESSION}, undefined, true,
    'TEST_FIXTURE_ADMISSION_REQUEST');
  const namespace = 'v4:' + await parts.signer.keyed(JSON.stringify(['owner','oauth',env.OAUTH_SUBJECT])) + ':';
  const expectedSession = await parts.signer.keyed(JSON.stringify([namespace,'chatgpt',env.HOST_SESSION]));
  return {association, bridge, access, resolved, window:{createdAt:resolved.row.created_at,
    expiresAt:resolved.row.expires_at, budgetOwnerScope:association.budgetOwnerScope},
    ownerNamespaceMatches:resolved.row.creation_hash?.startsWith(namespace) === true,
    sessionBindingMatches:resolved.row.session_hash === expectedSession};
}
export default { async fetch(request, env) {
  try {
    processInstance ??= crypto.randomUUID();
    const input = await request.json();
    const now = Number(env.TEST_NOW);
    const parts = make(env, now);
    if (input.action === 'association') {
      const association = await oauthAssociation(parts.signer, env.OAUTH_SUBJECT, env.HOST_SESSION);
      return reply({association, processInstance});
    }
    if (input.action === 'publish-legacy') {
      const legacy = new CatalogCore(parts.store, parts.config, parts.clock, async () => {
        providerDispatches++;
        return new Response('TEST FIXTURE legacy provider dispatch blocked', {status:599});
      });
      const publication = await legacy.publish(input.workspaceId, {requestId:'TEST_FIXTURE_LEGACY_PUBLISH',
        expectedVersion:input.expectedVersion, label:'TEST FIXTURE original v3 publication'});
      const publicRead = await legacy.publicList(publication.url.split('/').at(-1));
      return reply({publication, publicRead, processInstance, providerDispatches});
    }
    if (input.action === 'legacy-read') {
      const legacy = new CatalogCore(parts.store, parts.config, parts.clock, async () => {
        providerDispatches++;
        return new Response('TEST FIXTURE legacy provider dispatch blocked', {status:599});
      });
      return reply({publicRead:await legacy.publicList(input.slug), processInstance, providerDispatches});
    }
    const bound = await bind(env, now, parts);
    const {store, config, registry} = parts;
    const workspaceId = bound.resolved.row.workspace_id;
    if (input.action === 'admit') {
      const row = await store.workspace(workspaceId);
      return reply({processInstance, association:bound.association, access:bound.resolved.row,
        ownerNamespaceMatches:bound.ownerNamespaceMatches, sessionBindingMatches:bound.sessionBindingMatches,
        workspaceId, version:row.version, state:row.state, providerDispatches});
    }
    const operations = new LocalWorkspaceOperations(store, registry, config, parts.clock);
    if (input.action === 'edit-publish') {
      const before = await store.workspace(workspaceId);
      const orderedRefs = [...before.state.draft].reverse();
      const edited = await operations.edit(workspaceId, {contract_version:'4.0.0',
        client_request_id:'TEST_FIXTURE_REORDER_EDIT', expected_draft_version:before.version,
        product_refs:orderedRefs, label:'TEST FIXTURE restored ordered draft'}, bound.window);
      const publication = await operations.publish(workspaceId, {contract_version:'4.0.0',
        client_request_id:'TEST_FIXTURE_RESTORED_PUBLISH', expected_draft_version:edited.workspace.draft_version,
        selection:{kind:'draft'}, label:'TEST FIXTURE restored publication', affiliate_mode:'allow_unmonetized'}, bound.window);
      const slug = new URL(publication.publication.results_url).pathname.split('/').at(-1);
      const publicRead = await operations.publicList(slug);
      const state = await store.workspace(workspaceId);
      return reply({processInstance, association:bound.association, access:bound.resolved.row,
        ownerNamespaceMatches:bound.ownerNamespaceMatches, sessionBindingMatches:bound.sessionBindingMatches,
        workspaceId, version:state.version, state:state.state, edited, publication, slug, publicRead, providerDispatches});
    }
    if (input.action === 'recover') {
      const state = await store.workspace(workspaceId);
      const privateRead = await operations.read(workspaceId, {contract_version:'4.0.0', page_size:30}, bound.window);
      const publicRead = await operations.publicList(input.slug);
      return reply({processInstance, association:bound.association, access:bound.resolved.row,
        ownerNamespaceMatches:bound.ownerNamespaceMatches, sessionBindingMatches:bound.sessionBindingMatches,
        workspaceId, version:state.version, state:state.state, privateRead, publicRead, providerDispatches});
    }
    if (input.action === 'expire-publication') {
      const publicRead = await operations.publicList(input.slug);
      const state = await store.workspace(workspaceId);
      return reply({processInstance, workspaceId, access:bound.resolved.row, state:state.state, publicRead, providerDispatches});
    }
    return reply({error:'unknown fixture action'}, 404);
  } catch (error) {
    return reply({errorCode:error?.code ?? error?.name ?? 'unknown', message:String(error)}, 500);
  }
}};
`;
}

async function migrations(db: D1Database) {
  const files = (await readdir(migrationsDir)).filter(file => file.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = (await readFile(join(migrationsDir, file), 'utf8')).replace(/^\s*--.*$/gm, '');
    for (const statement of sql.split(';').map(part => part.trim()).filter(Boolean)) await db.prepare(statement).run();
  }
  return files;
}

function miniflareOptions(persistence: string, now: number, bundle: string) {
  return convertV4MiniflareOptions({resourcePersistencePath:persistence, workers:[{
    name:'core-recovery-fixture', modules:true, scriptPath:bundle,
    compatibilityDate:'2026-10-18', compatibilityFlags:['nodejs_compat'],
    d1Databases:{DB:'core-recovery-fixture-db'},
    bindings:{TEST_NOW:String(now), TEST_PROVIDER_SECRET:providerSecret,
      SESSION_SECRET:sessionSecret, OAUTH_SUBJECT:subject, HOST_SESSION:hostSession},
  }], outboundService:async () => {
    outboundAttempts++;
    return new Response('TEST FIXTURE outbound blocked', {status:599});
  }});
}

async function start(persistence: string, now: number, bundle: string) {
  await mkdir(persistence, {recursive:true});
  mf = new Miniflare(miniflareOptions(persistence, now, bundle));
  const instance = mf;
  return {mf:instance, db:await instance.getD1Database('DB','core-recovery-fixture'),
    worker:await instance.getWorker('core-recovery-fixture')};
}
async function stop(instance: Miniflare | undefined) {
  if (!instance) return;
  await instance.dispose();
  if (mf === instance) mf = undefined;
}
async function call(worker: {fetch:(request:RequestInfo, init?:RequestInit)=>Promise<Response>}, action: string, values: Record<string,unknown> = {}) {
  const response = await worker.fetch('http://fixture.local/rehearsal', {
    method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({action,...values}),
  });
  const body = await response.json() as Record<string, any>;
  if (!response.ok) throw new Error(`fixture worker action ${action} failed: ${body.errorCode ?? response.status}`);
  return body;
}
async function migrate(db: D1Database) { return migrations(db); }
async function snapshot(db: D1Database, sourceId: string, slug: string, budgetOwner: string) {
  const workspace = await db.prepare('SELECT id,version,state_json,updated_at FROM runtime_workspaces WHERE id=?')
    .bind(sourceId).first();
  const access = await db.prepare('SELECT * FROM runtime_access WHERE workspace_id=?').bind(sourceId).first();
  const publication = await db.prepare(`SELECT l.id,l.slug,l.revision,l.current_revision_id,r.name,r.items_json,
    r.published_at,r.expires_at FROM runtime_lists l JOIN runtime_revisions r ON r.id=l.current_revision_id
    WHERE l.slug=?`).bind(slug).first();
  const ledger = await db.prepare('SELECT id,provider,operation,created_at,day,month,state,workspace_id FROM runtime_provider_requests WHERE workspace_id=? ORDER BY id')
    .bind(budgetOwner).all();
  return {workspace,access,publication,ledger:ledger.results};
}
async function seedLedger(db: D1Database, owner: string) {
  const rows = [
    {id:'fixture-ledger-completed',provider:'serpapi',state:'completed',created_at:baseNow-50_000},
    {id:'fixture-ledger-ambiguous',provider:'fixture_organic',state:'possibly_consumed',created_at:baseNow-40_000},
  ];
  for (const row of rows) {
    const stamp = new Date(row.created_at).toISOString();
    await db.prepare(`INSERT INTO runtime_provider_requests(id,provider,operation,created_at,day,month,state,workspace_id)
      VALUES (?,?, 'catalog', ?, ?, ?, ?, ?)`).bind(row.id,row.provider,row.created_at,
      stamp.slice(0,10),stamp.slice(0,7),row.state,owner).run();
  }
  return rows;
}

const temp = await mkdtemp(join(runtime,'scripts','.v4-core-recovery-'));
const originalDir = join(temp,'original-persistent');
const restoredDir = join(temp,'restored-copy');
const rollbackDir = join(temp,'rollback-copy');
const entryPath = join(temp,'recovery-entry.ts');
const bundlePath = join(temp,'recovery-entry.mjs');
const sources = [
  'src/core/store.ts','src/core/catalog.ts','src/core/catalog-engine.ts','src/core/catalog-retention.ts',
  'src/core/legacy-workspace.ts','src/core/local-workspace.ts','src/core/model.ts','src/providers/registry.ts',
  'src/providers/observation.ts','src/providers/identity.ts','src/worker/access.ts','src/worker/legacy-admission.ts',
];
const report: Record<string,unknown> = {task:'T04j',started_at:new Date().toISOString(),passed:false,
  checks,check_count:0,assertion_count:0,source_hashes:{},provider_dispatches:0,outbound_attempts:0,real_provider_requests:0};

try {
  await writeFile(entryPath,workerEntrySource());
  await build({entryPoints:[entryPath],bundle:true,format:'esm',platform:'browser',target:'es2023',
    outfile:bundlePath,legalComments:'none',logLevel:'silent'});
  const sourceHashes: Record<string,string> = {};
  for (const source of sources) sourceHashes[source] = hash(await readFile(resolve(runtime,source)));
  sourceHashes['scripts/v4-core-recovery.ts'] = hash(await readFile(resolve(runtime,'scripts/v4-core-recovery.ts')));
  report.source_hashes = sourceHashes;
  const migrationFiles = await readdir(migrationsDir);
  report.migration_files = migrationFiles.filter(file => file.endsWith('.sql')).sort();
  const migrationHashes: Record<string,string> = {};
  for (const file of report.migration_files as string[]) migrationHashes[file] = hash(await readFile(join(migrationsDir,file)));
  report.migration_hashes = migrationHashes;
  pass('temporary test-only current-source Worker compiled with esbuild');

  let current = await start(originalDir,baseNow,bundlePath);
  const migrationSet = await migrate(current.db);
  deep(migrationSet,report.migration_files,'complete migrations applied in source order');
  pass('fresh original persistent workerd initialized with complete migrations');
  const derived = await call(current.worker,'association');
  const association = derived.association;
  const originalState = {
    products:Object.fromEntries([
      legacyProduct('product_legacy_first','B000000001','TEST FIXTURE original first product'),
      legacyProduct('product_legacy_second','B000000002','TEST FIXTURE original second product'),
    ].map(product => [product.ref,product])),
    batches:[{id:'batch_legacy_recovery_01',label:'TEST FIXTURE original two product query',refs:batchRefs,
      createdAt:baseNow-5_000}], draft:draftRefs,label:'TEST FIXTURE original legacy draft',activeList:null,
  };
  const fixture = {workspaceId,version:7,createdAt:baseNow-60_000,expiresAt:workspaceExpiry,state:originalState,
    legacySessionHash:association.legacySessionHash,budgetOwnerScope:association.budgetOwnerScope,ledger:await seedLedger(current.db,association.budgetOwnerScope)};
  report.fixture_sha256 = hash(json(fixture));
  await current.db.prepare('INSERT INTO runtime_workspaces(id,version,state_json,updated_at) VALUES (?,?,?,?)')
    .bind(workspaceId,7,json(originalState),baseNow-1_000).run();
  await current.db.prepare(`INSERT INTO runtime_access(workspace_id,session_hash,creation_hash,capability_hash,created_at,expires_at)
    VALUES (?,?,NULL,?,?,?)`).bind(workspaceId,association.legacySessionHash,
      'TEST_FIXTURE_LEGACY_CAPABILITY_HASH',fixture.createdAt,fixture.expiresAt).run();
  const legacyPublish = await call(current.worker,'publish-legacy',{workspaceId,expectedVersion:7});
  const legacySlug = new URL(legacyPublish.publication.url).pathname.split('/').at(-1)!;
  equal(legacyPublish.publicRead.status,'active','original v3 public publication is live before copying');
  equal(legacyPublish.publicRead.items.length,2,'original v3 publication contains two products');
  pass('synthetic legacy workspace/access/owner ledger and original v3 publication seeded');

  const originalSnapshot = await snapshot(current.db,workspaceId,legacySlug,association.budgetOwnerScope);
  ok(originalSnapshot.workspace && originalSnapshot.access && originalSnapshot.publication,
    'original source, access and immutable publication rows captured');
  deep(originalSnapshot.ledger.map((row:any)=>[row.provider,row.state]),
    [['fixture_organic','possibly_consumed'],['serpapi','completed']],'fixture ledger spans provider IDs and states');
  const originalSnapshotHash = hash(json(originalSnapshot));
  await stop(current.mf); current = undefined as never;
  await cp(originalDir,restoredDir,{recursive:true,errorOnExist:true});
  pass('closed original persistence copied to a distinct restored directory');

  let restored = await start(restoredDir,baseNow,bundlePath);
  let beforeImport = await snapshot(restored.db,workspaceId,legacySlug,association.budgetOwnerScope);
  deep(beforeImport,originalSnapshot,'restored legacy baseline exactly matches original before admission');
  const legacyRead = await call(restored.worker,'legacy-read',{slug:legacySlug});
  equal(legacyRead.publicRead.status,'active','legacy publication readable from restored persistence before admission');
  const admitted = await call(restored.worker,'admit');
  ok(admitted.workspaceId !== workspaceId,'v4 admission creates a distinct workspace namespace');
  equal(admitted.access.created_at,fixture.createdAt,'imported owner access keeps original creation timestamp');
  equal(admitted.access.expires_at,fixture.expiresAt,'imported owner access keeps original expiry timestamp');
  ok(typeof admitted.access.creation_hash==='string' && admitted.access.creation_hash.startsWith('v4:'),
    'v4 access row has an owner-scoped namespace marker');
  equal(admitted.ownerNamespaceMatches,true,'v4 access namespace matches the exact OAuth principal');
  equal(admitted.sessionBindingMatches,true,'v4 access session binding matches the exact forwarded session');
  ok(admitted.access.session_hash !== association.legacySessionHash,'v4 access session hash is separate from legacy source');
  equal(admitted.state.legacyImport.sourceVersion,originalSnapshot.workspace.version,
    'admission diagnostic records exact original source version');
  deep(admitted.state.draft,draftRefs,'import keeps original draft order');
  deep(admitted.state.batches[0].refs,batchRefs,'import keeps original batch ref order');
  deep(Object.keys(admitted.state.products).sort(),[...batchRefs].sort(),'import keeps both legacy product refs');
  for (const ref of batchRefs) {
    const product = admitted.state.products[ref];
    equal(product.data.offers[0].source.retrieved_at,new Date(baseNow-10_000).toISOString(),`${ref} source retrieval date retained`);
    equal(product.data.offers[0].source.expires_at,new Date(sourceExpiry).toISOString(),`${ref} source expiry retained`);
  }
  equal(admitted.state.activeList,null,'legacy active-list ID is not copied as v4 active publication');
  equal(admitted.state.legacyImport.legacyActiveList,legacyPublish.publication.listId,'old active-list ID is retained only in private import diagnostics');
  beforeImport = await snapshot(restored.db,workspaceId,legacySlug,association.budgetOwnerScope);
  deep(beforeImport,originalSnapshot,'admission leaves legacy source/access/publication/ledger bytes unchanged');
  const v4AccessRows = await restored.db.prepare("SELECT count(*) AS n FROM runtime_access WHERE creation_hash LIKE 'v4:%'").first<number>('n');
  equal(v4AccessRows,1,'single new v4 access admission exists');
  pass('restored legacy baseline admitted through current LegacyAdmissionCore and scoped Access');

  const changed = await call(restored.worker,'edit-publish');
  deep(changed.state.draft,[...draftRefs].reverse(),'local edit commits requested product order');
  deep(changed.state.batches[0].refs,batchRefs,'local edit leaves imported historical batch order intact');
  equal(changed.publication.publication.affiliate_status,'unmonetized','restored publication uses no affiliate config');
  equal(changed.publication.publication.item_count,2,'restored immutable publication contains both products');
  deep(changed.publicRead.items.map((item:any)=>item.product.product_ref),[...draftRefs].reverse(),
    'published snapshot follows the edited ordered selection');
  equal(changed.publication.publication.expires_at,new Date(sourceExpiry).toISOString(),
    'new publication expiry is bounded by the original source expiry');
  const v4Slug = changed.slug;
  ok(v4Slug !== legacySlug,'new v4 publication uses a distinct immutable slug');
  equal(await restored.db.prepare('SELECT count(*) AS n FROM runtime_lists').first<number>('n'),2,
    'new v4 publication creates a separate immutable list record');
  const afterMutation = await snapshot(restored.db,workspaceId,legacySlug,association.budgetOwnerScope);
  deep(afterMutation,originalSnapshot,'v4 edit/publication leaves original v3 rows and historical ledger unchanged');
  equal(changed.providerDispatches,0,'application provider dispatcher remained unused');
  equal(outboundAttempts,0,'all external outbound traffic remained blocked and unused');
  pass('ordered local edit and unmonetized immutable publication completed without provider dispatch');

  const firstProcess = changed.processInstance;
  await stop(restored.mf); restored = undefined as never;
  let restarted = await start(restoredDir,baseNow+60_000,bundlePath);
  const recovered = await call(restarted.worker,'recover',{slug:v4Slug});
  ok(recovered.processInstance !== firstProcess,'recovery ran in a newly started workerd instance');
  equal(recovered.workspaceId,changed.workspaceId,'fresh instance recovered the same imported owner workspace');
  deep(recovered.state.draft,[...draftRefs].reverse(),'fresh instance recovered ordered private draft');
  deep(recovered.privateRead.workspace.draft_product_refs,[...draftRefs].reverse(),'actual local private read recovered ordered draft');
  deep(recovered.privateRead.search_batches[0].product_refs,batchRefs,'fresh private read recovered original batch order');
  equal(recovered.privateRead.publications[0].results_url,changed.publication.publication.results_url,
    'fresh private read recovers the exact immutable publication URL');
  equal(recovered.publicRead.status,'active','fresh instance recovered immutable public publication');
  deep(recovered.publicRead.items.map((item:any)=>item.product.product_ref),[...draftRefs].reverse(),
    'fresh instance recovered ordered publication contents');
  equal(recovered.publicRead.expiresAt,new Date(sourceExpiry).toISOString(),'restarted publication retains original source expiry');
  deep(await snapshot(restarted.db,workspaceId,legacySlug,association.budgetOwnerScope),originalSnapshot,
    'restart preserves legacy source/access/publication bytes and historical ledger');
  const recoveredProducts = batchRefs.map((ref:string)=>recovered.state.products[ref]);
  deep(recoveredProducts.map((product:any)=>product.data.offers[0].source.retrieved_at),
    [new Date(baseNow-10_000).toISOString(),new Date(baseNow-10_000).toISOString()],
    'restart retains imported original source dates');
  equal(recovered.providerDispatches,0,'restart recovery made no application provider dispatch');
  pass('fresh workerd recovered persisted D1 admission, private state, publication, dates, and ledger');

  await stop(restarted.mf); restarted = undefined as never;
  let expiryBoot = await start(restoredDir,sourceExpiry,bundlePath);
  const expiryResult = await call(expiryBoot.worker,'expire-publication',{slug:v4Slug});
  equal(expiryResult.publicRead.status,'expired','publication is expired at its exact original source deadline');
  deep(expiryResult.publicRead.items,[],'expired public read returns no item data');
  equal(expiryResult.publicRead.expiresAt,new Date(sourceExpiry).toISOString(),'expiry is unchanged at exact deadline');
  const expiredWorkspace = await expiryBoot.db.prepare('SELECT created_at,expires_at FROM runtime_access WHERE workspace_id=?')
    .bind(changed.workspaceId).first();
  deep(expiredWorkspace,{created_at:fixture.createdAt,expires_at:fixture.expiresAt},
    'exact-expiry read does not renew imported workspace window');
  const persisted = await expiryBoot.db.prepare('SELECT state_json FROM runtime_workspaces WHERE id=?')
    .bind(changed.workspaceId).first<{state_json:string}>();
  const persistedState = JSON.parse(persisted!.state_json);
  deep(batchRefs.map((ref:string)=>persistedState.products[ref].data.offers[0].source.expires_at),
    [new Date(sourceExpiry).toISOString(),new Date(sourceExpiry).toISOString()],
    'exact-expiry read does not renew imported source facts');
  equal(outboundAttempts,0,'exact-expiry phase used no outbound traffic');
  pass('exact original source/publication deadline returns expired empty public read without renewal');
  await stop(expiryBoot.mf); expiryBoot = undefined as never;

  await cp(originalDir,rollbackDir,{recursive:true,errorOnExist:true});
  let rollback = await start(rollbackDir,baseNow,bundlePath);
  const rolledBack = await snapshot(rollback.db,workspaceId,legacySlug,association.budgetOwnerScope);
  deep(rolledBack,originalSnapshot,'rollback copy retains original v3 workspace/access/publication/ledger bytes');
  const noImported = await rollback.db.prepare("SELECT count(*) AS n FROM runtime_access WHERE creation_hash LIKE 'v4:%'").first<number>('n');
  equal(noImported,0,'rollback copy contains no v4 access admission');
  const originalOnly = await rollback.db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first<number>('n');
  equal(originalOnly,1,'rollback copy contains only the original legacy workspace');
  const oldPublic = await call(rollback.worker,'legacy-read',{slug:legacySlug});
  equal(oldPublic.publicRead.status,'active','original v3 public publication remains readable on rollback copy');
  deep(oldPublic.publicRead.items,legacyPublish.publicRead.items,'rollback v3 publication bytes project identically');
  equal(oldPublic.providerDispatches,0,'rollback read used no provider dispatch');
  equal(outboundAttempts,0,'rollback rehearsal used no external outbound traffic');
  pass('independent rollback copy boots with original v3 data and no imported v4 admission');

  report.passed = true;
  report.checks = checks;
  report.check_count = checks.length;
  report.assertion_count = assertions;
  report.legacy_slug = legacySlug;
  report.v4_slug = v4Slug;
  report.closed_copy_succeeded = true;
  report.original_database_binary_hashed = false;
  report.provider_dispatches = 0;
  report.outbound_attempts = outboundAttempts;
  report.real_provider_requests = 0;
  report.completed_at = new Date().toISOString();
  await writeFile(resolve(root,'docs/v4/evidence/T04j-core-recovery.json'),json(report)+'\n');
  console.log(JSON.stringify(report,null,2));
} catch (error) {
  report.passed = false;
  report.checks = checks;
  report.check_count = checks.length;
  report.assertion_count = assertions;
  report.error = error instanceof Error ? error.message : String(error);
  report.completed_at = new Date().toISOString();
  await writeFile(resolve(root,'docs/v4/evidence/T04j-core-recovery.json'),json(report)+'\n');
  throw error;
} finally {
  try { await stop(mf); }
  finally { await rm(temp,{recursive:true,force:true}); }
}
