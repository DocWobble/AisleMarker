import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['contracts-tests/**/*.test.ts'], environment: 'node' } });
