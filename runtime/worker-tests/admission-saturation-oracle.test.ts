import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { DAY } from '../src/core/model';
import { Access, WireFault } from '../src/worker/access';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots', 'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_access', 'runtime_admission', 'runtime_maintenance', 'runtime_workspaces'];
const now = Date.UTC(2026, 9, 17, 12, 0, 0);
const bucket = Math.floor(now / 60_000);
const access = new Access(new CatalogCore(store, { apiKey: 'TEST_FIXTURE_SECRET', liveRequests: false,
  dailyCap: 20, monthlyCap: 250, ttlMs: DAY }, () => now, async () => {
  throw new Error('TEST FIXTURE outbound must remain disabled');
}), 'TEST_FIXTURE_ACCESS_SECRET_WITH_AT_LEAST_THIRTY_TWO_BYTES', 'TEST_FIXTURE');

beforeAll(async () => { await applyD1Migrations(db, Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]); });
beforeEach(async () => { await db.batch(tables.map(table => db.prepare(`DELETE FROM ${table}`))); });

const tableCount = async (table: string): Promise<number> => Number(await db.prepare(`SELECT count(*) AS n FROM ${table}`).first('n'));
const admissionCount = async (key: string): Promise<number> => Number(await db.prepare('SELECT count FROM runtime_admission WHERE key=?').bind(key).first('count') ?? 0);
const identityCount = (identity: string) => access.keyed(identity).then(key => admissionCount(`client:${key}:${bucket}`));

it('atomically admits exactly 300 of 400 concurrent requests across ten client identities', async () => {
  const attempts = await Promise.allSettled(Array.from({ length: 400 }, (_, index) => access.throttle(`TEST FIXTURE flood ${index % 10}`)));
  expect(attempts.filter(result => result.status === 'fulfilled')).toHaveLength(300);
  const rejected = attempts.filter(result => result.status === 'rejected');
  expect(rejected).toHaveLength(100);
  expect(rejected.every(result => result.reason instanceof WireFault && result.reason.code === 'throttled')).toBe(true);
  expect(await admissionCount(`global:${bucket}`)).toBe(300);
  const clientCounts = await Promise.all(Array.from({ length: 10 }, (_, index) => identityCount(`TEST FIXTURE flood ${index}`)));
  expect(clientCounts.every(count => count > 0 && count <= 60)).toBe(true);
  expect(await tableCount('runtime_admission')).toBe(11);
  expect(await tableCount('runtime_provider_requests')).toBe(0);
  expect(await tableCount('runtime_workspaces')).toBe(0);
}, 15_000);

it('enforces the per-client cap of 60 for one identity under 100 concurrent attempts', async () => {
  const attempts = await Promise.allSettled(Array.from({ length: 100 }, () => access.throttle('TEST FIXTURE single client')));
  expect(attempts.filter(result => result.status === 'fulfilled')).toHaveLength(60);
  const rejected = attempts.filter(result => result.status === 'rejected');
  expect(rejected).toHaveLength(40);
  expect(rejected.every(result => result.reason instanceof WireFault && result.reason.code === 'throttled')).toBe(true);
  expect(await identityCount('TEST FIXTURE single client')).toBe(60);
  expect(await admissionCount(`global:${bucket}`)).toBeLessThanOrEqual(300);
  expect(await tableCount('runtime_provider_requests')).toBe(0);
  expect(await tableCount('runtime_workspaces')).toBe(0);
});
