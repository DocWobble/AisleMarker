import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { CONTRACT_VERSION } from '../src/contracts/v4/common.ts';
import type { ToolName } from '../src/contracts/v4/operations.ts';
import { examples } from '../src/contracts/v4/examples.ts';
import { validateExchange } from '../src/contracts/v4/exchange.ts';
import { errorMessages, instructions, parseInput, toolDefinitions } from '../src/contracts/v4/tools.ts';

const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const referenceDirs = [
  resolve(repoRoot, 'submission/aislemarker/skills/aislemarker-shopping/references'),
  resolve(repoRoot, 'deploy/personal-plugin/skills/aislemarker-shopping/references'),
];
const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
  throw new Error('Usage: export-v4-command-reference.ts [--check]');
}
const check = args[0] === '--check';
const expectedNames: ToolName[] = [
  'open_workspace', 'search_products', 'get_list_state', 'edit_list', 'publish_list',
];
const tools = toolDefinitions();
const names = tools.map(tool => tool.name);
if (JSON.stringify(names) !== JSON.stringify(expectedNames)) {
  throw new Error(`Expected exactly the five v4 tools: ${expectedNames.join(', ')}`);
}

function code(value: unknown): string {
  return `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``;
}

function markdownCell(value: unknown): string {
  return String(value).replaceAll('|', '\\|').replaceAll('\n', ' ');
}

const successfulExamples = new Map<ToolName, { input: unknown; output: unknown }>();
for (const call of examples.calls) {
  const output = validateExchange(call.tool, call.input, call.output);
  if (output.status === 'success' && !successfulExamples.has(call.tool)) {
    successfulExamples.set(call.tool, { input: parseInput(call.tool, call.input), output });
  }
}
for (const name of expectedNames) {
  if (!successfulExamples.has(name)) throw new Error(`Missing successful executable example for ${name}`);
}

for (const invalid of examples.invalid_inputs) {
  let rejected = false;
  try {
    parseInput(invalid.tool, invalid.input);
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error(`Expected v4 parseInput to reject invalid example for ${invalid.tool}`);
}

const generated = new Map<string, string>();
const errorRows = Object.entries(errorMessages).map(([errorCode, message]) =>
  `| \`${markdownCell(errorCode)}\` | ${markdownCell(message)} |`);
const invalidRows = examples.invalid_inputs.map(item => {
  const reason = /marketplace|prime_only|expected_revision|create_new/i.test(item.reason)
    ? 'An unsupported additional field or value is rejected by the strict v4 input contract.'
    : item.reason.replace(/^INVALID:\s*/, 'Rejected: ');
  return `| \`${item.tool}\` | ${markdownCell(reason)} |`;
});

generated.set('commands.md', `# AisleMarker v4 command reference

Generated from executable v4 contracts. Contract version: \`${CONTRACT_VERSION}\`. Exactly five tools are advertised: ${expectedNames.map(name => `\`${name}\``).join(', ')}.

Consult the relevant tool page for its complete input JSON Schema, validated synthetic request/response example, and linked output JSON Schema. Use only the listed tool names and schema fields. The schemas include supported fields, defaults, and bounds. If authenticated live discovery differs, report the mismatch and follow the live schema.

| Tool | Command page |
|---|---|
${expectedNames.map(name => `| \`${name}\` | [\`${name}\`](commands/${name}.md) |`).join('\n')}

## Shared operational instructions

${instructions}

## Synthetic example notice

${examples.notice}

## Fixed error catalog

Messages below come only from the v4 contract's fixed error catalog.

| Code | Message |
|---|---|
${errorRows.join('\n')}

## Rejected input examples

Every source invalid-input example is checked with executable v4 \`parseInput\`; generation fails if any is accepted. The examples are synthetic and intentionally invalid.

| Tool | Rejection case |
|---|---|
${invalidRows.join('\n')}
`);

for (const tool of tools) {
  const example = successfulExamples.get(tool.name)!;
  const page = `# \`${tool.name}\`

${tool.description}

## Annotations

${code(tool.annotations)}

## OAuth security schemes

${code(tool.securitySchemes)}

## Complete input JSON Schema

Defaults, supported values, and numeric or text bounds are copied from the executable v4 input contract.

${code(tool.inputSchema)}

## Validated synthetic example input

${examples.notice}

${code(example.input)}

## Validated synthetic example output

This is the first successful source example for this tool and passes v4 \`validateExchange\`.

${code(example.output)}

## Output JSON Schema

Open the complete [${tool.name} output schema](${tool.name}.output.schema.json) when decoding a response.
`;
  generated.set(`commands/${tool.name}.md`, page);
  generated.set(`commands/${tool.name}.output.schema.json`, `${JSON.stringify(tool.outputSchema, null, 2)}\n`);
}

const expectedCommandFiles = [...generated.keys()]
  .filter(path => path.startsWith('commands/'))
  .map(path => path.slice('commands/'.length))
  .sort();

for (const referenceDir of referenceDirs) {
  const commandsDir = join(referenceDir, 'commands');
  if (check) {
    for (const [relative, content] of generated) {
      const path = join(referenceDir, relative);
      let actual: string;
      try {
        actual = readFileSync(path, 'utf8');
      } catch {
        throw new Error(`Missing generated v4 reference file: ${path}`);
      }
      if (actual !== content) throw new Error(`Stale v4 command reference file: ${path}`);
    }
    const actualCommandFiles = readdirSync(commandsDir).sort();
    if (JSON.stringify(actualCommandFiles) !== JSON.stringify(expectedCommandFiles)) {
      throw new Error(`Unexpected v4 command reference file list in ${commandsDir}`);
    }
  } else {
    mkdirSync(commandsDir, { recursive: true });
    for (const [relative, content] of generated) writeFileSync(join(referenceDir, relative), content);
  }
}

console.log(`${check ? 'Verified' : 'Generated'} ${generated.size} v4 reference files in ${referenceDirs.length} directories; validated ${examples.calls.length} calls and ${examples.invalid_inputs.length} invalid inputs.`);
