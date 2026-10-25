# T02c1 author evidence

Status: RED observed; awaiting coordinator checkpoint before implementation.

## RED

- Candidate baseline at RED: `7130c76`; prerequisite T02b was accepted by Sol6.1 at `c8056b8`.
- Added `runtime/contracts-tests/v4-tools.test.ts` covering the five neutral tool definitions, exact input/output JSON Schema modes and metadata, neutral instructions/descriptions, closed error and retry mapping, safe input parsing, all five valid outputs, generic and structured search errors, false/zero preservation, and malformed/unknown/oversized/unserializable boundary failures.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-tools` from the worktree root.
- Result: exit 1 before tests loaded; Vitest reported `Cannot find module '../src/contracts/v4/tools.ts'` imported by `contracts-tests/v4-tools.test.ts`. The operation contract module does not exist yet.
- No v4 source module was created or changed before observing RED. No v3, package, provider, network, install, generated file, or commit action was performed.

Next: coordinator checkpoint of the RED test and evidence; then implement the exact T02c1 exports.
