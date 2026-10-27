import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [cloudflareTest(async () => ({
    main: new URL('./test/local-worker.ts', import.meta.url).pathname,
    miniflare: {
      compatibilityDate: '2026-10-16',
      compatibilityFlags: ['nodejs_compat'],
      d1Databases: ['DB'],
      bindings: { TEST_MIGRATIONS: await readD1Migrations(new URL('./migrations', import.meta.url).pathname) },
      outboundService: async () => new Response('LOCAL TEST: outbound network disabled', { status: 599 }),
    },
  }))],
  test: { include: ['test/core.test.ts', 'test/broker.test.ts', 'test/catalog-engine.test.ts', 'test/local-workspace.test.ts', 'test/legacy-workspace.test.ts', 'test/catalog-retention.test.ts', 'test/catalog-render.test.ts', 'test/providers/serpapi-amazon.test.ts', 'test/bundle-options.test.ts', 'test/providers/creators-amazon.test.ts'] },
});
