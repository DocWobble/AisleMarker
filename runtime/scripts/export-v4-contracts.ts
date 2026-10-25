import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  errorResult, freshness, identity, offer, product, publication, privateResultMeta, requestMeta,
  source, workspace, CONTRACT_VERSION,
} from '../src/contracts/v4/common.ts';
import { contracts } from '../src/contracts/v4/operations.ts';
import { instructions, toolDefinitions } from '../src/contracts/v4/tools.ts';
import { EXCHANGE_RULES } from '../src/contracts/v4/exchange.ts';
import { examples } from '../src/contracts/v4/examples.ts';

const compare = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;

function collectRuntimeRules(files: Record<string, unknown>) {
  const rules = new Map<string, Map<string, Map<string, { file: string; pointer: string }>>>();
  const walk = (value: unknown, file: string, pointer: string): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, file, `${pointer}/${index}`));
      return;
    }
    if (value === null || typeof value !== 'object') return;
    const node = value as Record<string, unknown>;
    const ids = node['x-aislemarker-runtime-rules'];
    if (Array.isArray(ids)) {
      for (const id of new Set(ids)) {
        if (typeof id !== 'string' || typeof node.description !== 'string') {
          throw new Error(`Malformed runtime rule metadata at ${file}#${pointer}`);
        }
        const descriptions = rules.get(id) ?? new Map<string, Map<string, { file: string; pointer: string }>>();
        const locations = descriptions.get(node.description) ?? new Map<string, { file: string; pointer: string }>();
        locations.set(`${file}\u0000${pointer}`, { file, pointer });
        descriptions.set(node.description, locations);
        rules.set(id, descriptions);
      }
    }
    for (const [key, child] of Object.entries(node)) {
      const token = key.replace(/~/g, '~0').replace(/\//g, '~1');
      walk(child, file, `${pointer}/${token}`);
    }
  };
  for (const [file, value] of Object.entries(files).sort(([left], [right]) => compare(left, right))) {
    walk(value, file, '');
  }
  return [...rules.entries()].sort(([left], [right]) => compare(left, right)).map(([id, descriptions]) => ({
    id,
    descriptions: [...descriptions.entries()].sort(([left], [right]) => compare(left, right)).map(([description, locations]) => ({
      description,
      locations: [...locations.values()].sort((left, right) =>
        compare(left.file, right.file) || compare(left.pointer, right.pointer)),
    })),
  }));
}

function buildArtifacts(): Record<string, unknown> {
  const artifacts: Record<string, unknown> = {};
  for (const [name, schemas] of Object.entries(contracts)) {
    artifacts[`${name}.input.schema.json`] = z.toJSONSchema(schemas.input, { io: 'input' });
    artifacts[`${name}.output.schema.json`] = {
      ...z.toJSONSchema(schemas.output, { io: 'output' }),
      type: 'object',
    };
  }
  const sharedSchemas = {
    product, publication, error: errorResult, workspace, identity, offer, source, freshness,
    'request-meta': requestMeta, 'private-result-meta': privateResultMeta,
  };
  for (const [name, schema] of Object.entries(sharedSchemas)) {
    artifacts[`${name}.schema.json`] = z.toJSONSchema(schema, { io: 'output' });
  }
  artifacts['examples.json'] = examples;
  artifacts['tools.json'] = {
    contract_version: CONTRACT_VERSION,
    endpoint: 'https://aislemarker.xyz/mcp',
    implementation_status: 'provisional_offline_not_deployed_not_frozen',
    instructions,
    tools: toolDefinitions(),
  };
  artifacts['semantic-rules.json'] = {
    runtime_rules: collectRuntimeRules(artifacts),
    exchange_rules: EXCHANGE_RULES,
  };
  return artifacts;
}

function parseArguments(args: string[]): { check: boolean; outputDirectory: string } {
  let check = false;
  let outputDirectory: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--check') {
      if (check) throw new Error('Duplicate --check argument');
      check = true;
      continue;
    }
    if (argument === '--output-dir') {
      if (outputDirectory !== undefined) throw new Error('Duplicate --output-dir argument');
      const value = args[index + 1];
      if (!value || value.startsWith('--')) throw new Error('--output-dir requires a path');
      outputDirectory = resolve(process.cwd(), value);
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }
  const defaultDirectory = fileURLToPath(new URL('../../docs/v4/contracts/', import.meta.url));
  return { check, outputDirectory: outputDirectory ?? defaultDirectory };
}

function runExport(args: string[]): void {
  const { check, outputDirectory } = parseArguments(args);
  const artifacts = buildArtifacts();
  const fileNames = Object.keys(artifacts).sort(compare);
  if (check) {
    for (const name of fileNames) {
      const expected = Buffer.from(`${JSON.stringify(artifacts[name], null, 2)}\n`, 'utf8');
      let actual: Buffer;
      try {
        actual = readFileSync(resolve(outputDirectory, name));
      } catch {
        throw new Error(`Missing contract artifact: ${name}`);
      }
      if (!actual.equals(expected)) throw new Error(`Stale contract artifact: ${name}`);
    }
    return;
  }
  mkdirSync(outputDirectory, { recursive: true });
  for (const name of fileNames) {
    writeFileSync(resolve(outputDirectory, name), `${JSON.stringify(artifacts[name], null, 2)}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runExport(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : 'Contract export failed'}\n`);
    process.exitCode = 1;
  }
}
