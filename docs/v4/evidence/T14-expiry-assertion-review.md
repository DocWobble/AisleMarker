# T14 expiry assertion review

**ACCEPT** for the bounded assertion change.

- Read `/home/director/AUDIT_LOG.md` first and then `/home/director/AGENTS.md`.
- At `49a0d47`, the oracle only forbade any `<img` on the 410 response. The working diff replaces that with the ordered exact `src` sequence `/static/wordmark.svg`, `/static/horizon.svg`, plus an image-tag count of exactly two. The existing expired-product text and Amazon purchase-link prohibitions remain intact.
- `runtime/src/worker/catalog-render.ts:162` emits exactly those two fixed same-origin brand images for the expired page. Its regular published-list renderer is separate (`:171`).
- Ran the assertion predicates with Node 24: the renderer-shaped two-image base case passed. Missing image, catalog image, external image, duplicated third image, src-less extra image, and wrong second path all failed.
- `git diff --name-only` showed only `runtime/scripts/v4-release-bundle-oracle.ts` and `dist/runtime/v4/worker.mjs`. The only TypeScript source diff is the requested harness assertion. The compiled bundle is a generated artifact; `docs/v4/evidence/T14-visual-compiled.json` records source revision `49a0d478b818fb64e2c340d9b859a0dd83f1f2ae`, bundle path `dist/runtime/v4/worker.mjs`, hash `b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8`, and `passed: true`. It is untracked evidence, not a source edit.

Commands: `git status --short`; `git diff -- runtime/scripts/v4-release-bundle-oracle.ts`; `rg ... runtime/src/worker/catalog-render.ts`; Node 24 inline predicate check; read compiled evidence JSON. No source edits or broad tests performed.
