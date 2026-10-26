import type { CoreSettings, Usage } from './model.ts';

/** Aggregate reservation limits across every configured provider and reservation state. */
export async function ledgerAccounting(db: D1Database, config: CoreSettings, ownerScope: string | null,
  usage: Usage, now: number, local = false) {
  const stamp = new Date(now).toISOString();
  const rows = await db.prepare(`SELECT sum(day=?) AS daily, sum(month=?) AS monthly, count(*) AS lifetime
    FROM runtime_provider_requests`).bind(stamp.slice(0, 10), stamp.slice(0, 7))
    .first<{ daily: number | null; monthly: number | null; lifetime: number }>();
  const remaining = Math.max(0, Math.min(config.dailyCap - (rows?.daily ?? 0),
    config.monthlyCap - (rows?.monthly ?? 0), config.lifetimeCap - (rows?.lifetime ?? 0)));
  const owner = ownerScope ? await db.prepare('SELECT count(*) AS count FROM runtime_provider_requests WHERE workspace_id=?')
    .bind(ownerScope).first<{ count: number }>() : null;
  const workspaceRemaining = ownerScope === null ? remaining :
    Math.max(0, Math.min(remaining, config.workspaceCap - (owner?.count ?? 0)));
  const attempted = local ? 0 : usage.attempted;
  const confirmed = local ? 0 : usage.confirmed ?? 0;
  const possiblyConsumed = local ? 0 : usage.possible ?? 0;
  return {
    reserved_calls: attempted,
    dispatched_calls: attempted,
    confirmed_consumed_calls: confirmed,
    possibly_consumed_calls: possiblyConsumed,
    confirmed_free_calls: Math.max(0, attempted - confirmed - possiblyConsumed),
    cache_hits: local ? 0 : usage.cacheHits,
    coalesced_calls: 0,
    quota_remaining: {
      workspace_remaining: workspaceRemaining,
      global_remaining: remaining,
      // This is the next daily accounting boundary; it does not promise that other caps reset then.
      resets_at: new Date(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate() + 1)).toISOString(),
    },
  };
}
