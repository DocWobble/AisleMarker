import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { contracts } from '../src/contracts/operations.ts';
import { CONTRACT_VERSION, product, publication, errorResult, requestMeta, privateResultMeta } from '../src/contracts/common.ts';
import { instructions, toolDefinitions } from '../src/contracts/tools.ts';
import { examples } from '../src/contracts/examples.ts';

const directory = fileURLToPath(new URL('../../docs/runtime-contracts/', import.meta.url));
mkdirSync(directory, { recursive: true });
const check = process.argv.includes('--check');
function save(name: string, value: unknown) {
  const rendered = JSON.stringify(value, null, 2) + '\n';
  const path = directory + name;
  if (check) {
    if (readFileSync(path, 'utf8') !== rendered) throw new Error(`Stale contract: ${path}. Run contracts:export.`);
  } else writeFileSync(path, rendered);
}
for (const [name, schemas] of Object.entries(contracts)) {
  save(`${name}.input.schema.json`, z.toJSONSchema(schemas.input, { io: 'input' }));
  save(`${name}.output.schema.json`, { ...z.toJSONSchema(schemas.output), type: 'object' });
}
for (const [name, schema] of Object.entries({ product, publication, error: errorResult,
  'request-meta': requestMeta, 'private-result-meta': privateResultMeta })) {
  save(`${name}.schema.json`, z.toJSONSchema(schema));
}
save('examples.json', { ...examples, calls: examples.calls.filter(call => call.tool !== 'get_product_details') });
save('tools.json', { contract_version: CONTRACT_VERSION, endpoint: 'https://aislemarker.xyz/mcp',
  implementation_status: 'release_candidate_not_yet_deployed', instructions, tools: toolDefinitions() });
