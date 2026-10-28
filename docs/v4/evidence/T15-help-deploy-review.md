# T15 help deployment recipe review

**ACCEPT** — source review only; recipe not run and no network access performed.

- `docs/v4/evidence/T15-help-deploy-operator.py:16-32` pins the expected current live module hash, accepted runtime source baseline `e4e15b8`, exact bundle path and SHA supplied on the command line, exact caller-supplied `HEAD`, and a clean worktree. Lines 33-38 refuse any diff in runtime source, migrations, Worker config, or assets from the accepted baseline. The supplied bundle hash was independently read from local bytes: `db85dad388ee7b5ae3f01e4b205b0aa4457bd73729c5c817f4f640f649ee5368`, size `1,951,453` bytes.
- Lines 64-75 perform read-only preflight, require the expected currently deployed `b90a4fd6...` module, check compatibility settings, and capture D1 state before upload. `current_version` from `deploy_initial_v4.py:144-148` requires exactly one active version at 100%, both before and after deployment.
- Lines 77-84 read the existing publication via SELECT and require the expected row hash and original publication/expiry timestamps before deployment. Lines 117-118 require the exact same proof after deployment.
- Binding construction/readback uses `metadata_for`; line 113 requires exact post-upload binding metadata equality. Lines 114-115 also check compatibility settings. The helper preserves secret bindings by `keep_bindings: ['secret_text']` (defined in `deploy_initial_v4.py:80-103`).
- The only production mutation is the Worker script multipart PUT at lines 99-106. The recipe performs no migration or provider request. It checks the downloaded active module hash, new version, bindings/settings, provider-row count equality and publication proof after upload (`111-118`). The provider ledger guard uses row-count equality, matching the prior T14 deployment recipe; no ledger write path appears in this recipe.
- Compared with `docs/v4/evidence/T14-visual-deploy-operator.py`, the T15 recipe strengthens the live module precondition and exact publication proof, while retaining exact artifact, clean HEAD/worktree, runtime-diff, binding, active-version and post-upload checks.

No deployment authorization is implied by this review; the recipe remains unexecuted.
