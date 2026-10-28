# Runtime help compiled-oracle review

The assigned change is limited to `runtime/scripts/v4-release-bundle-oracle.ts`. It preserves the legacy tool discovery equality check and adds an initialize regression for the frozen base-instructions SHA, exact static runtime guidance after the base, exact `\n\nAisleMarker runtime help (JSON data):\n` marker, `help_version: 1`, `argument_schema_source: "tools/list"`, exact five command names/descriptions/required and optional argument names/annotations, and the advertised Amazon US catalog selector `{ merchant_filter: ["amazon_us"] }` plus US/USD market. The first successful compiled search takes its selector from that parsed advertisement. Reports now include `base_instructions_sha256` and `runtime_help_sha256` beside the full initialize `instructions_sha256`. Existing isolation, budget, failure, restart, and expiry predicates were left in place.

No compiled harness was run and no generic artifact or evidence JSON was written. After the root coordinator confirms author files are ready, the exact future invocation is:

```sh
node --experimental-strip-types runtime/scripts/v4-release-bundle-oracle.ts --report docs/v4/evidence/T15-runtime-help-compiled.json
```

This command writes the compiled generic artifact at `dist/runtime/v4/worker.mjs` as part of its existing behavior; only run after the coordinator clears that write.

## Integration review correction

The initial concern that `catalogDirectory` invented country/currency pairs within one descriptor was withdrawn after coordinator review: registry selection semantics independently check country and currency membership, so their product matches supported query behavior. `catalogDirectory` unions those pairs by merchant ID across registrations without cross-pairing values between adapters. Registry snapshots validate descriptors and reject secrets embedded in descriptors, and runtime help serializes only merchant IDs/labels, selector IDs, market values, and static command metadata; no secret or provider URL exposure was observed.
