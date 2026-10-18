import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { toolDefinitions, instructions, parseInput, makeError, errorMessages } from '../src/contracts/tools.ts';
import { CONTRACT_VERSION, type accounting } from '../src/contracts/common.ts';
import type { ToolName } from '../src/contracts/operations.ts';
import { examples } from '../src/contracts/examples.ts';

const referenceDir = fileURLToPath(new URL('../../submission/aislemarker/skills/aislemarker-shopping/references/', import.meta.url));
const indexPath = join(referenceDir, 'commands.md');
const commandsDir = join(referenceDir, 'commands');
const check = process.argv.includes('--check');
const expectedNames: ToolName[] = ['open_workspace', 'search_products', 'get_list_state', 'edit_list', 'publish_list'];
const tools = toolDefinitions();
if (JSON.stringify(tools.map(tool => tool.name)) !== JSON.stringify(expectedNames)) {
  throw new Error(`Expected exactly the public v3 tools: ${expectedNames.join(', ')}`);
}
const fakeAccounting: accounting = {
  reserved_calls: 0, dispatched_calls: 0, confirmed_consumed_calls: 0,
  possibly_consumed_calls: 0, confirmed_free_calls: 0, cache_hits: 0, coalesced_calls: 0,
  quota_remaining: { workspace_remaining: 0, global_remaining: 0, resets_at: '2026-10-18T00:00:00Z' },
};

function code(value: unknown) { return `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``; }
function baseExample(name: ToolName): Record<string, any> {
  const call = examples.calls.find(item => item.tool === name);
  if (!call) throw new Error(`Missing executable fixture example for ${name}`);
  return structuredClone(call.input) as Record<string, any>;
}
function rejected(name: ToolName, payload: unknown) {
  try {
    parseInput(name, payload);
  } catch {
    return true;
  }
  throw new Error(`Expected ${name} input to be rejected by parseInput`);
}
function accepted(name: ToolName, payload: unknown) { parseInput(name, payload); }
function markdownCell(value: unknown) { return String(value).replaceAll('|', '\\|').replaceAll('\n', ' '); }

const invalidInputs: Array<{ tool: ToolName; case: string; input: unknown }> = [];
invalidInputs.push({ tool: 'open_workspace', case: 'create must omit workspace_id', input: {
  contract_version: CONTRACT_VERSION, client_request_id: 'fixture_request_001', action: 'create', workspace_id: 'fixture_workspace_001',
} });
invalidInputs.push({ tool: 'open_workspace', case: 'rotate_capability requires workspace_id', input: {
  contract_version: CONTRACT_VERSION, client_request_id: 'fixture_request_002', action: 'rotate_capability',
} });
const searchBase = { contract_version: CONTRACT_VERSION, client_request_id: 'fixture_request_003',
  expected_draft_version: 0, max_upstream_calls: 0 };
const query = { query_id: 'fixture_query_001', query: 'sump pump' };
invalidInputs.push({ tool: 'search_products', case: 'query_id values must be unique in one batch', input: {
  ...searchBase, queries: [query, { ...query }],
} });
invalidInputs.push({ tool: 'search_products', case: 'sum of query max_results cannot exceed 100', input: {
  ...searchBase, queries: [{ ...query, max_results: 60 }, { ...query, query_id: 'fixture_query_002', max_results: 50 }],
} });
invalidInputs.push({ tool: 'search_products', case: 'budget_min cannot exceed budget_max', input: {
  ...searchBase, queries: [{ ...query, budget_min: 101, budget_max: 100 }],
} });
invalidInputs.push({ tool: 'edit_list', case: 'product_refs must be unique', input: {
  contract_version: CONTRACT_VERSION, client_request_id: 'fixture_request_004', expected_draft_version: 0,
  product_refs: ['fixture_product_01', 'fixture_product_01'],
} });
invalidInputs.push({ tool: 'publish_list', case: 'create_new=true cannot be combined with list_id', input: {
  contract_version: CONTRACT_VERSION, client_request_id: 'fixture_request_005', expected_draft_version: 0,
  expected_revision: 0, create_new: true, list_id: 'fixture_list_0001',
} });
for (const item of invalidInputs) rejected(item.tool, item.input);
const deprecatedFlagNonzeroRevision = { ...baseExample('publish_list'), create_new: true, expected_revision: 7 };
accepted('publish_list', deprecatedFlagNonzeroRevision);

const generated = new Map<string, string>();
const errors = Object.keys(errorMessages).map(errorCode => {
  const result = makeError(errorCode as keyof typeof errorMessages, 'fixture_request_001', fakeAccounting, 'fixture');
  return { code: errorCode, message: result.error.message, retry: result.error.retry };
});
const publicInstructions = `${instructions.split(/(?<=\.)\s+/).filter(sentence => {
  const lower = sentence.toLowerCase();
  return !lower.includes('legacy') && !lower.includes('fallback capabilities') && !lower.includes('no additional chatgpt user authentication');
}).join(' ')} Use search_products with marketplace US; include delivery_zip when supplied or needed for delivery-related constraints. Only the five tools documented below are public. Connect through the anonymous OAuth 2.1 consent flow, requesting the \`aislemarker:workspace\` scope. This does not request a shopper identity, shopping account, profile or personal information; the host sends the bearer token automatically. The token identifies the grant subject within the service, while raw \`openai/session\` values are only correlation hints. Do not ask the user to handle tokens.`;

generated.set('commands.md', `# AisleMarker agent command reference

Generated from executable contracts. Contract version: \`${CONTRACT_VERSION}\`. Exactly five tools are advertised: ${expectedNames.map(name => `\`${name}\``).join(', ')}. \`get_product_details\` and legacy \`search_amazon_products\` are unsupported.

Before calling a tool or using an unfamiliar argument, consult this index and open only the relevant tool command page from the table below. Use that page's complete input schema and validated example; open its linked output schema when decoding a response. Call only listed names and schema fields. Reject unknown commands or fields and never invent arguments. If live discovery differs, follow the live advertised schema and report the mismatch.

| Tool | Command page |
|---|---|
${expectedNames.map(name => `| \`${name}\` | [\`${name}\`](commands/${name}.md) |`).join('\n')}

## Shared operational instructions

${publicInstructions}

## Behavioral constraints

| Tool or surface | Rule |
|---|---|
| \`open_workspace\` | \`action="create"\` must omit \`workspace_id\`; \`action="rotate_capability"\` requires it. |
| \`search_products\` | Before a metered search, use a user-supplied five-digit US ZIP. Query IDs are unique; total \`max_results\` per batch is at most 100; \`budget_min\` cannot exceed \`budget_max\`; send 1–5 queries. No automatic provider pagination, detail fanout, or retries. |
| Sponsored results | \`exclude_sponsored=true\` (default) removes only products explicitly known to be sponsored; unknown sponsorship is retained and flagged by default. \`exclude_sponsored=false\` includes all otherwise-valid sponsored and nonsponsored results; it is not sponsored-only. \`unknown_sponsorship="exclude"\` separately removes unknowns. |
| \`edit_list\` | \`product_refs\` must be unique and specify the complete ordered draft membership. |
| \`publish_list\` | Selection refs are unique. \`expected_revision\` is active-publication compare-and-swap: 0 for first, 1 for second, then use the observed active revision. Optional \`list_id\` selects the active list; it never authorizes overwriting a prior URL. Every explicit publish creates a fresh immutable URL; replay of the same request ID/body returns its original URL. Deprecated \`create_new\` has no effect on URL creation, only prohibits combining with \`list_id\`; nonzero expected revision is allowed. |
| Every request/response | Input is limited to 32,768 UTF-8 bytes; output is limited to 524,288 UTF-8 bytes. Unknown fields are rejected. |
| Freshness | Facts and publications expire by their source deadlines, within 24 hours. Publication does not extend freshness. Expired content requires an explicit new search. |
| \`get_list_state\` | Signed cursors bind workspace, saved workspace version, and \`page_size\`. Keep page size fixed through a cursor chain; restart after workspace changes. |

## OAuth connection and session scope

Each public tool declares its OAuth security scheme below its description. Connect with OAuth 2.1 consent for \`aislemarker:workspace\`; the client host sends the bearer token automatically. The service uses the validated grant subject to namespace session correlation. \`openai/session\` alone is not authentication or proof of workspace ownership. Raw bearer tokens are handled by the host and service, never the model. Optional fallback capabilities are internal client transport only; they are not required for the public OAuth connection. End-to-end acceptance by the intended host remains unproven.

## Error code, message, and retry mapping

Generated by calling \`makeError\` for every code with a synthetic zero-call ledger; accounting fields are fixtures.

| Code | Message | Retry |
|---|---|---|
${errors.map(error => `| \`${error.code}\` | ${markdownCell(error.message)} | \`${error.retry}\` |`).join('\n')}

## Input validation examples

The exporter runs these seven invalid inputs through executable \`parseInput\` and fails if any is accepted. It also confirms that \`create_new=true\` with nonzero \`expected_revision\` is accepted. These are validation cases, not invented runtime error statuses.

| Tool | Invalid case |
|---|---|
${invalidInputs.map(item => `| \`${item.tool}\` | ${markdownCell(item.case)} |`).join('\n')}
`);

for (const tool of tools) {
  const input = parseInput(tool.name, baseExample(tool.name));
  const page = `# \`${tool.name}\`

${tool.description}

Annotations:

${code(tool.annotations)}

OAuth security schemes:

${code(tool.securitySchemes)}

## Input JSON Schema

${code(tool.inputSchema)}

## Validated example input

This example is parsed by the executable \`parseInput\` contract during generation.

${code(input)}

## Output JSON Schema

Open the complete [${tool.name} output schema](${tool.name}.output.schema.json) when decoding this tool's response.
`;
  generated.set(`commands/${tool.name}.md`, page);
  generated.set(`commands/${tool.name}.output.schema.json`, `${JSON.stringify(tool.outputSchema, null, 2)}\n`);
}

if (check) {
  for (const [relative, content] of generated) {
    const path = relative === 'commands.md' ? indexPath : join(referenceDir, relative);
    if (readFileSync(path, 'utf8') !== content) throw new Error(`Stale command reference file: ${path}. Run the command-reference exporter.`);
  }
  const expectedFiles = [...generated.keys()].filter(path => path.startsWith('commands/')).map(path => path.slice('commands/'.length)).sort();
  const actualFiles = readdirSync(commandsDir).sort();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) throw new Error(`Unexpected generated command files in ${commandsDir}`);
} else {
  mkdirSync(commandsDir, { recursive: true });
  for (const [relative, content] of generated) {
    const path = relative === 'commands.md' ? indexPath : join(referenceDir, relative);
    writeFileSync(path, content);
  }
}
