import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';
export default defineConfig({plugins:[cloudflareTest(async()=>({
 main:new URL('./src/worker/index.ts',import.meta.url).pathname,
 miniflare:{compatibilityDate:'2026-10-16',compatibilityFlags:['nodejs_compat','global_fetch_strictly_public'],d1Databases:['DB'],kvNamespaces:['OAUTH_KV'],
 bindings:{TEST_MIGRATIONS:await readD1Migrations(new URL('./migrations',import.meta.url).pathname),SESSION_SECRET:'TEST_FIXTURE_SESSION_SECRET_32_BYTES_LONG',AMAZON_ASSOCIATES_TAG:'aislemarker-20',OPENAI_APPS_CHALLENGE:'TEST_OPENAI_CHALLENGE_TOKEN'},
 outboundService:async()=>new Response('TEST FIXTURES: outbound disabled',{status:599})},
}))],test:{include:['worker-tests/**/*.test.ts']}});
