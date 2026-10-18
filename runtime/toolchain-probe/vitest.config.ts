import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';
export default defineConfig({ root: import.meta.dirname, plugins: [cloudflareTest({ main: new URL('./worker.ts', import.meta.url).pathname, miniflare: { compatibilityDate: '2026-10-16', compatibilityFlags: ['nodejs_compat'], d1Databases: ['DB'], outboundService: async () => new Response('Network disabled in disposable probe', {status: 599}) } })], test: { include: ['./smoke.test.ts'] } });
