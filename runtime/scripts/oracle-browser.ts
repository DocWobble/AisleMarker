import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { convertV4MiniflareOptions, Miniflare, type V4MiniflareOptions } from 'miniflare';

const here = dirname(fileURLToPath(import.meta.url));
const runtime = resolve(here, '..');
const root = resolve(runtime, '..');
const bundle = join(root, 'dist/runtime/worker.mjs');
const assetBundle = join(root, 'dist/runtime/assets.json');
const migrations = join(runtime, 'migrations');
const DAY = 86_400_000;

async function newestMtime(path: string): Promise<number> {
  const info = await stat(path);
  if (!info.isDirectory()) return info.mtimeMs;
  const children = await readdir(path, { withFileTypes: true });
  return Math.max(info.mtimeMs, ...await Promise.all(children.map((child) => newestMtime(join(path, child.name)))));
}

const bundleStat = await stat(bundle);
const requiredBuildTime = Math.max(await newestMtime(join(runtime, 'src')), (await stat(assetBundle)).mtimeMs);
if (bundleStat.mtimeMs < requiredBuildTime) {
  throw new Error(`Compiled Worker is stale: ${bundle} predates runtime/src or dist/runtime/assets.json; rebuild it before running this fixture.`);
}
const bundleSha = createHash('sha256').update(await readFile(bundle)).digest('hex');

const mf = new Miniflare(convertV4MiniflareOptions({
  scriptPath: bundle,
  modules: true,
  compatibilityDate: '2026-10-18',
  compatibilityFlags: ['nodejs_compat', 'global_fetch_strictly_public'],
  host: '127.0.0.1',
  port: 8789,
  d1Databases: { DB: 'aislemarker-oracle-d1' },
  kvNamespaces: { OAUTH_KV: 'aislemarker-oracle-oauth' },
  bindings: {
    SESSION_SECRET: 'TEST_FIXTURE_ONLY_SESSION_SECRET_32_BYTES',
    AMAZON_ASSOCIATES_TAG: 'testfixture-20',
    LIVE_REQUESTS: 'false',
    DAILY_CAP: '0',
    MONTHLY_CAP: '0',
    WORKSPACE_CAP: '0',
  },
  outboundService: async () => new Response('TEST FIXTURE: outbound requests disabled', { status: 599 }),
  logRequests: false,
} satisfies V4MiniflareOptions));

try {
  const db = await mf.getD1Database('DB');
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()) {
    const sql = (await readFile(join(migrations, file), 'utf8')).replace(/^\s*--.*$/gm, '');
    for (const statement of sql.split(';').map((value) => value.trim()).filter(Boolean)) await db.prepare(statement).run();
  }

  const now = Date.now();
  const expiresAt = now + DAY;
  const malicious = 'TEST FIXTURE </h2><script>document.documentElement.dataset.oracleExecuted="yes"</script><h2> quote-break " onmouseover="document.documentElement.dataset.oracleExecuted="yes"';
  const items = [{
    ref: 'TEST_FIXTURE_REF_0001', asin: 'B000000001', marketplace: 'US', title: malicious, description: `<img src=x onerror="document.documentElement.dataset.oracleExecuted='yes'"> TEST FIXTURE ${malicious}`,
    price: 19.99, rating: 4.4, reviewCount: 17, currency: 'USD',
    imageUrl: 'https://attacker.example/oracle-image.jpg', prime: true, sponsored: false, position: 1,
    sourceData: {
      title: malicious, description: malicious,
      link: 'https://attacker.example/quote" onmouseover="document.documentElement.dataset.oracleExecuted="yes',
      thumbnail: 'https://attacker.example/oracle-source-image.jpg',
      specs: { [malicious]: malicious, TEST_FIXTURE_quote: '" ><script>document.documentElement.dataset.oracleExecuted="yes"</script>' },
    },
    details: { product_details: { TEST_FIXTURE_manufacturer: malicious }, item_specifications: { [malicious]: malicious } },
    warnings: [malicious], fetchedAt: now - 1_000, expiresAt,
    amazonUrl: 'https://www.amazon.com/dp/B000000001?tag=testfixture-20',
  }];
  await db.prepare('INSERT INTO runtime_lists(id,workspace_id,slug,revision,current_revision_id) VALUES (?,?,?,?,?)')
    .bind('TEST_FIXTURE_LIST_0001', 'TEST_FIXTURE_WORKSPACE_0001', 'FIXTURE_PUBLIC_0001', 1, 'TEST_FIXTURE_REVISION_0001').run();
  await db.prepare('INSERT INTO runtime_revisions(id,list_id,name,items_json,published_at,expires_at) VALUES (?,?,?,?,?,?)')
    .bind('TEST_FIXTURE_REVISION_0001', 'TEST_FIXTURE_LIST_0001', `TEST FIXTURE ${malicious}`, JSON.stringify(items), now, expiresAt).run();

  await mf.ready;
  console.log('URL=http://127.0.0.1:8789/amzn/FIXTURE_PUBLIC_0001');
  console.log(`BUNDLE_SHA256=${bundleSha}`);
} catch (error) {
  await mf.dispose();
  throw error;
}

const shutdown = async () => { await mf.dispose(); process.exit(0); };
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
