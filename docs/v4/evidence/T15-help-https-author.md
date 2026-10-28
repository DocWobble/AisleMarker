# HTTPS verifier runtime-help compatibility

## RED

Before the verifier helper existed, the targeted HTTPS safety tests failed during collection because `RUNTIME_HELP_GUIDANCE` was missing from `scripts.verify_v4_https`. This confirmed the newly added tests exercised the missing contract.

## GREEN

After implementing the pure verifier and wiring it into the HTTPS flow, the targeted suite passed: 24 passed. Ruff passed for both owned files, and `git diff --check` passed.

The verifier confirms the exact frozen instructions prefix hash, exact stable generic guidance and one runtime-help marker; parses version 1 JSON using `tools/list`; matches command help to authenticated discovery; validates strict catalog/selector/market shapes, uniqueness and nonempty values while permitting an empty catalog directory; and computes separate base, full-initialize and JSON-help hashes. The evidence field `instructions_sha256` remains the frozen base hash for historical compatibility.

## Diff scope

Only `scripts/verify_v4_https.py` and `tests/test_v4_https_safety.py` were changed. Existing HTTPS safety checks and zero-provider assertions remain in place. No network, deployment, provider request, commit, or roster initialization was performed.
