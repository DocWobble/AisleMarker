import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  errorResult, freshness, identity, offer, product, publication, privateResultMeta, requestMeta,
  source, workspace,
} from '../src/contracts/v4/common.ts';
import { contracts } from '../src/contracts/v4/operations.ts';
import { toolDefinitions, instructions } from '../src/contracts/v4/tools.ts';
import { validateExchange, EXCHANGE_RULES } from '../src/contracts/v4/exchange.ts';
import { examples } from '../src/contracts/v4/examples.ts';

const runtimeRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const exporterPath = resolve(runtimeRoot, 'scripts/export-v4-contracts.ts');
const compare = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;
const outputFiles = [
  ...Object.keys(contracts).flatMap(name => [`${name}.input.schema.json`, `${name}.output.schema.json`]),
  'product.schema.json', 'publication.schema.json', 'error.schema.json', 'workspace.schema.json',
  'identity.schema.json', 'offer.schema.json', 'source.schema.json', 'freshness.schema.json',
  'request-meta.schema.json', 'private-result-meta.schema.json', 'examples.json', 'tools.json', 'semantic-rules.json',
].sort();

function withTempDir(run: (directory: string) => void): void {
  const directory = mkdtempSync(join(tmpdir(), 'aislemarker-v4-export-'));
  try { run(directory); } finally { rmSync(directory, { recursive: true, force: true }); }
}

function invoke(args: string[], cwd: string) {
  return spawnSync(process.execPath, [exporterPath, ...args], { cwd, encoding: 'utf8' });
}

function artifactSnapshot(directory: string): Array<{ name: string; bytes: string; mtimeNs: string }> {
  return readdirSync(directory).sort().map(name => ({
    name,
    bytes: readFileSync(join(directory, name), 'utf8'),
    mtimeNs: statSync(join(directory, name), { bigint: true }).mtimeNs.toString(),
  }));
}

function readJson(directory: string, name: string): any {
  return JSON.parse(readFileSync(join(directory, name), 'utf8'));
}

function collectRuntimeRules(files: Record<string, unknown>): Array<{
  id: string; descriptions: Array<{ description: string; locations: Array<{ file: string; pointer: string }> }>;
}> {
  const collected = new Map<string, Map<string, Array<{ file: string; pointer: string }>>>();
  const walk = (value: unknown, file: string, pointer: string): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, file, `${pointer}/${index}`));
      return;
    }
    if (value === null || typeof value !== 'object') return;
    const node = value as Record<string, unknown>;
    const rules = node['x-aislemarker-runtime-rules'];
    if (Array.isArray(rules)) {
      for (const id of rules) {
        if (typeof id !== 'string' || typeof node.description !== 'string') throw new Error('Malformed runtime rule metadata');
        const descriptions = collected.get(id) ?? new Map<string, Array<{ file: string; pointer: string }>>();
        const locations = descriptions.get(node.description) ?? [];
        locations.push({ file, pointer });
        descriptions.set(node.description, locations);
        collected.set(id, descriptions);
      }
    }
    for (const [key, child] of Object.entries(node)) {
      const token = key.replace(/~/g, '~0').replace(/\//g, '~1');
      walk(child, file, `${pointer}/${token}`);
    }
  };
  for (const [file, value] of Object.entries(files).sort(([a], [b]) => compare(a, b))) {
    walk(value, file, '');
  }
  return [...collected.entries()].sort(([a], [b]) => compare(a, b)).map(([id, descriptions]) => ({
    id,
    descriptions: [...descriptions.entries()].sort(([a], [b]) => compare(a, b)).map(([description, locations]) => ({
      description,
      locations: locations.sort((a, b) => compare(a.file, b.file) || compare(a.pointer, b.pointer)),
    })),
  }));
}

describe('provisional v4 contract exporter', () => {
  it('exports the deterministic complete artifact inventory to an explicit directory', () => {
    withTempDir(directory => {
      const result = invoke(['--output-dir', directory], tmpdir());
      expect(result.status, result.stderr).toBe(0);
      expect(readdirSync(directory).sort()).toEqual(outputFiles);
      for (const name of outputFiles) expect(readFileSync(join(directory, name), 'utf8').endsWith('\n')).toBe(true);
    });
  });

  it('matches the accepted operation schemas, shared schemas, tools, examples, and semantic rules', () => {
    withTempDir(directory => {
      const result = invoke(['--output-dir', directory], tmpdir());
      expect(result.status, result.stderr).toBe(0);
      for (const [name, schema] of Object.entries(contracts)) {
        expect(readJson(directory, `${name}.input.schema.json`)).toEqual(z.toJSONSchema(schema.input, { io: 'input' }));
        expect(readJson(directory, `${name}.output.schema.json`)).toEqual({
          ...z.toJSONSchema(schema.output, { io: 'output' }), type: 'object',
        });
      }
      const sharedSchemas = {
        product, publication, error: errorResult, workspace, identity, offer, source, freshness,
        'request-meta': requestMeta, 'private-result-meta': privateResultMeta,
      };
      for (const [name, schema] of Object.entries(sharedSchemas)) {
        expect(readJson(directory, `${name}.schema.json`)).toEqual(z.toJSONSchema(schema, { io: 'output' }));
      }
      expect(readJson(directory, 'examples.json')).toEqual(examples);
      expect(readJson(directory, 'tools.json')).toEqual({
        contract_version: '4.0.0', endpoint: 'https://aislemarker.xyz/mcp',
        implementation_status: 'provisional_offline_not_deployed_not_frozen', instructions, tools: toolDefinitions(),
      });
      const schemaArtifacts = Object.fromEntries(outputFiles.filter(name => name.endsWith('.json') && name !== 'semantic-rules.json')
        .map(name => [name, readJson(directory, name)]));
      const semanticRules = readJson(directory, 'semantic-rules.json');
      expect(semanticRules.runtime_rules).toEqual(collectRuntimeRules(schemaArtifacts));
      expect(semanticRules.exchange_rules).toEqual(EXCHANGE_RULES);
      expect(JSON.stringify(readJson(directory, 'private-result-meta.schema.json'))).not.toMatch(/fixture capability value|secret-token/i);
    });
  });

  it('produces byte-identical files on repeated exports and check mode does not rewrite them', () => {
    withTempDir(directory => {
      const first = invoke(['--output-dir', directory], tmpdir());
      expect(first.status, first.stderr).toBe(0);
      const before = artifactSnapshot(directory);
      const second = invoke(['--output-dir', directory], tmpdir());
      expect(second.status, second.stderr).toBe(0);
      expect(artifactSnapshot(directory).map(({ name, bytes }) => ({ name, bytes })))
        .toEqual(before.map(({ name, bytes }) => ({ name, bytes })));
      const beforeCheck = artifactSnapshot(directory);
      const checked = invoke(['--check', '--output-dir', directory], tmpdir());
      expect(checked.status, checked.stderr).toBe(0);
      expect(artifactSnapshot(directory)).toEqual(beforeCheck);
    });
  });

  it('fails check mode on stale or missing artifacts without creating or rewriting files', () => {
    withTempDir(directory => {
      const exported = invoke(['--output-dir', directory], tmpdir());
      expect(exported.status, exported.stderr).toBe(0);
      const stalePath = join(directory, 'tools.json');
      writeFileSync(stalePath, '{"stale":true}\n');
      const staleBefore = readFileSync(stalePath, 'utf8');
      const staleCheck = invoke(['--check', '--output-dir', directory], tmpdir());
      expect(staleCheck.status).not.toBe(0);
      expect(readFileSync(stalePath, 'utf8')).toBe(staleBefore);
      const missingPath = join(directory, 'search_products.input.schema.json');
      unlinkSync(missingPath);
      const beforeMissingCheck = readdirSync(directory).sort();
      const missingCheck = invoke(['--check', '--output-dir', directory], tmpdir());
      expect(missingCheck.status).not.toBe(0);
      expect(readdirSync(directory).sort()).toEqual(beforeMissingCheck);
      const nonexistent = join(directory, 'missing-output-dir');
      const missingDirectoryCheck = invoke(['--check', '--output-dir', nonexistent], tmpdir());
      expect(missingDirectoryCheck.status).not.toBe(0);
      expect(readdirSync(directory)).not.toContain(basename(nonexistent));
    });
  });

  it('rejects unsupported, missing, and malformed command arguments', () => {
    withTempDir(directory => {
      expect(invoke(['--unknown'], directory).status).not.toBe(0);
      expect(invoke(['--output-dir'], directory).status).not.toBe(0);
      expect(invoke(['--check', '--output-dir', '--unknown'], directory).status).not.toBe(0);
      expect(invoke(['--check', '--check'], directory).status).not.toBe(0);
    });
  });

  it('reexports the accepted v4 modules through the barrel without changing behavior', async () => {
    const barrel = await import('../src/contracts/v4/index.ts');
    expect(barrel.contracts).toBe(contracts);
    expect(barrel.examples).toBe(examples);
    expect(barrel.toolDefinitions).toBe(toolDefinitions);
    expect(barrel.validateExchange).toBe(validateExchange);
    expect(barrel.EXCHANGE_RULES).toBe(EXCHANGE_RULES);
  });

  it('adds only the requested package scripts and exporter typecheck include', () => {
    const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect(packageJson.scripts['v4:contracts:export']).toBe('node scripts/export-v4-contracts.ts');
    expect(packageJson.scripts['v4:contracts:check']).toBe('node scripts/export-v4-contracts.ts --check');
    const tsconfig = JSON.parse(readFileSync(new URL('../tsconfig.contracts.json', import.meta.url), 'utf8'));
    expect(tsconfig.include).toContain('scripts/export-v4-contracts.ts');
  });
});
