# T10a Creators API adapter author evidence

Implemented the documented, offline-only `creatorsAmazonProvider` in `runtime/src/providers/creators-amazon.ts`. It uses only `ProviderContext.request` for one auth and one SearchItems call per requested page; no access-token cache, retry, details/enrichment request, global fetch, registration, or real credential was added. The descriptor is disabled unless both credentials and a valid `-20` tag are supplied.

The adapter maps only documented fields. It leaves sponsorship, ratings/review counts, Prime, Fresh, Whole Foods, SNAP/EBT, and other eligibility flags unknown; requires one unique normalized GTIN candidate for GTIN identity; retains selected listing facts together; treats ambiguous listings as unknown for price and availability; rejects any explicit non-USD listing currency; and preserves source deadlines from `context.now()` plus `DAY`.

RED check before the adapter file existed:

```text
sh scripts/runtime-npm.sh run test:core -- test/providers/creators-amazon.test.ts
```

Observed exit 1: the focused suite could not import the missing adapter module.

Focused GREEN check:

```text
sh scripts/runtime-npm.sh run test:core -- test/providers/creators-amazon.test.ts
```

Observed final exit 0: **1 test file, 9 tests passed**. The fixtures check descriptor/configuration privacy; exact auth and SearchItems URLs, request bodies, headers, and two-call sequence; all documented sorts; page-two cursor and expiry pagination; unsupported region/currency/ZIP/constraints/sorts/pages/cursors with zero calls; auth failures; malformed, partial-error, oversized, failed and foreign-currency responses; item normalization and unknown signals; winner/sole/ambiguous listing rules; GTIN agreement/conflict; malformed ASIN dropping; and pure selected-only affiliate link generation.

Type checks and freeze check:

```text
sh scripts/runtime-npm.sh run typecheck:core
sh scripts/runtime-npm.sh run typecheck:worker
sh scripts/runtime-npm.sh run v4:freeze:check
```

Observed exit 0 for all three. Freeze check verified **55 frozen files, archive, actual discovery, and instructions** unchanged.

No live endpoint, provider call, real credential, install, full suite, deployment, registration change, or freeze recreation was performed. T10 coordinator integration and independent acceptance remain separate.
