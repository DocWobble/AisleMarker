# T13 HTTPS zero-budget shape verifier repair

The HTTPS verifier previously treated the structured `search_products` response as a request-level error and indexed `zero['error']`. The runtime contract in `runtime/src/contracts/v4/operations.ts` defines structured search output with per-query `results`; query errors carry a nullable `error`, and source outcomes distinguish `not_dispatched` with zero completed pages and a required fault. `runtime/src/core/catalog-engine.ts` maps a source call-ceiling fault to `not_dispatched`; the existing `runtime/test/catalog-engine.test.ts` and `runtime/worker-tests/v4-tools.test.ts` assert the `call_limit_reached` source error and zero attempted/dispatched behavior.

`assert_zero_budget_result` in `scripts/verify_v4_https.py` now validates the HTTPS response shape strictly: one query matching the submitted ID, search and query status `error`, no products or matches, zero reserved and dispatched calls, a query error with code `call_limit_reached`, and a nonempty source list where every source is `not_dispatched`, has zero completed pages, and reports `call_limit_reached`. The evidence writer records query and source errors from those actual structured outcomes. The `rpc` zero-call ceiling check remains unchanged.

`tests/test_v4_https_safety.py` adds a pure valid-shape regression and rejects wrong query/source errors, nonzero reserved or dispatched counts, empty source outcomes, and returned matches.

Observed red phase: after adding the valid contract-shape test before the assertion helper existed, the focused test command failed collection with `ImportError` because `assert_zero_budget_result` had not yet been added. The earlier live attempt recorded by the coordinator stopped at `KeyError` when the verifier indexed `zero['error']`; the structured result carries the error under `zero['results'][0]['error']` and each source outcome's own `error` field.

Observed green checks:

```text
PYTHONPATH=. /home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_v4_https_safety.py
9 passed in 0.01s; exit 0

python3 -m py_compile scripts/verify_v4_https.py
exit 0

git diff --check
exit 0
```

No HTTPS verifier execution, network request, runtime contract/freeze edit, Cloudflare action, provider call, or deployment was performed for this repair.
