# Runtime first-contact help amendment — 2026-10-27

Owner requested an agent-facing catalog directory on first contact and complete command help, like a Rust CLI. Natural-language Amazon search failed with merchant_filter ["amazon"]; D1 confirms unsupported_filter for both queries, zero dispatches, provider ledger12. Exact submitted arguments were reported by the originating ChatGPT; server persisted the result but only a hash of input.

## Decision

Keep the frozen portable package, five tool names, input/output schemas and base behavioral instructions byte-identical. Append a versioned runtime help JSON document to MCP initialize.instructions. Base instructions stay a verifiable prefix; equality of the entire initialize text is intentionally superseded by this owner-requested discovery amendment. Runtime data necessarily varies when configured catalogs change; it is not a plugin-package or tool-schema edit. Historical evidence and hashes remain historical.

Generate catalogs from enabled validated registry descriptors, never product data or API replies. Each catalog supplies its display label, exact merchant ID, executable merchant_filter JSON selector and supported country/currency pairs. Combine same-ID catalogs without inventing market pairs. Exclude secrets, API URLs, native provider protocols and disabled providers. No hardcoded Amazon aliases; unknown selectors still fail closed. No provider requests during discovery.

Generate all command names, descriptions, required/optional argument names and annotations from the same definitions used for tools/list. Exact nested argument types, defaults, bounds and output schemas remain in tools/list; the initialize help explicitly directs agents to those schemas instead of duplicating them. Static bootstrap: use advertised selectors exactly, never guess keys; when the catalog is absent, explain unavailability rather than broadening to other merchants.

## Checkpoints

- R1: source diagnosis and RED initialize regression observed; no paid request.
- R2: Luna catalog-directory helper/fixture tests, coordinator bootstrap and transport integration.
- R3: independent source/security review, core+Worker+types/frozen-byte verification, compiled proof using advertised selector.
- R4: exact artifact deployment with bindings, snapshots, original expiry and provider ledger preserved; fresh authenticated initialize/readback.
- R5: genuine natural-language host rerun showing discovery and correct selection. Owner remains in charge of recording/editing. Two real provider requests remain under original four-request allowance, subject to fresh ledger before dispatch.

Tally remains15/16; this amendment is not accepted or deployed until its evidence passes. No final reviewer video, public package or portal acceptance is claimed.

## Source checkpoint evidence

Coordinator independently ran core148/148 and Worker145/145; Worker typecheck and frozen55files/archive/discovery/base-instructions verification passed. Initial transport regression failed before implementation for missing runtime-help marker, then is included in the successful Worker suite. Luna authored directory and broker regressions (missing-module RED, focused2/2, broker15/15, core types). Separate Luna reviewed runtime integration, registry market semantics and Python verifier protections with no concrete blocker; review ran no duplicate tests. Python author observed24targeted safety tests/Ruff pass after RED missing-helper import. Compiled harness initially assumed marker immediately after base; coordinator identified the intervening guidance mismatch before execution and author corrected it. Actual compiled artifact verification and deployment remain pending.

Compiled actual Worker PASS: 9 groups, 6 controls, 11 intercepted attempts,0real. Bundle db85dad388ee7b5ae3f01e4b205b0aa4457bd73729c5c817f4f640f649ee5368, 1951453 bytes, retained as dist/runtime/v4/worker-t15-help.mjs. Generic historical worker.mjs restored byte-for-byte after harness output. Advertised selector successfully used by first compiled search; frozen base SHA e96e7fe5221cf0b106c700056b5ece1113a6f3f954ef8aa01d2f06246ae5166a. Not deployed yet.
