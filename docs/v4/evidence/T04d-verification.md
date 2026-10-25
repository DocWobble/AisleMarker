# T04d repair acceptance

Current verdict: **ACCEPT** candidate `2d69524deafbb4a75f0146a078d7ac40d15898cb`. Luna author; resumed independent Sol verifier. Prior rejection retained below.

Stage1: exact source repair replaces interpolated key text with fixed `Optional requested filter is unverified in returned data.`. Exact criterion key remains in coverage, while prose now satisfies safe text. Original `eligibility.snap` probe retains one item and every warning passes text(1000); unknown optional evidence is still flagged, not inferred true.

Stage2: no additional blocker identified in this one-line repair. Numeric/operator/negation/ordering/coverage behavior is unchanged from the independently reviewed18-assertion corpus. G1 changes only output schemas, leaving relevant query/key/text blocks unchanged as proved below.

Fresh checks at HEAD14e0c4b:

- `sh scripts/runtime-npm.sh run test:contracts -- catalog-filter v4-offer-matches`: exit0; **33 tests/2files =28filter+5G1**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: successful, no diagnostics.
- `sh scripts/runtime-npm.sh run typecheck:worker`: successful, no diagnostics.
- Existing Node24 original dotted-key warning assertion: exit0, retained1, all warning strings safe; exact new warning observed above.
- `git diff --check 2d69524^ 2d69524`: exit0.

Core typecheck remains intentionally blocked by the missing engine RED module recorded in prior report; no unrelated core repair demanded. Source SHA256 `ce90cf25389cc176eb29eb30fd83ed7c12eb8a06ac95a739b8738771d4d8cbd2`; test `fc031a54c227623552a1aad3b62abe3c108ddb4c6cef424e4778cc0f9199682a`.

Only this report edited for filter re-review; no source/tests, external requests/install/deployment.

---

# T04d independent verification

Verdict: **REJECT** candidate `0808ad892794237bc8a14f324b200461d0614f58`. Luna author; resumed independent Sol verifier. Only this report written for T04d.

## Stage 1 — specification blocker

Optional constraint warnings are not guaranteed safe product text. A valid query constraint `{key:'eligibility.snap',operator:'eq',value:true,required:false}` on a normalized item without that signal retains the item and emits `Optional constraint eligibility.snap is unverified in returned data.`. Independent `text(1000).safeParse(warning)` returns false because the valid dotted semantic key becomes URL-like prose. Such warning cannot enter product.unverified_requirements under the accepted schema. This is a valid normalizer/query input, not malformed caller data.

Repair should use fixed safe warning text or a safe prose representation of the key; coverage already carries exact criterion key in its schema-appropriate field. Add dotted-key warning safety regression. No source repair made by verifier.

## Stage 2 — quality/security

Other reviewed behavior follows the card: numeric unknown exclusion; strict scalar operators/no coercion; literal contains; prototype-looking signal names via exact array matching; attribute-only feature evidence/explicit negation; whole-term exclusions; stable preference/numeric sorting; independent overlapping coverage and no result limit. No additional blocker identified.

Independent **18 assertions** passed for all numeric operators, literal contains, incompatible numeric/string eq unknown, eight explicit feature-negative forms, overlapping budget/rating/review/sponsorship counts, no input mutation, and26-row coverage schema bound. The unsafe dotted-key warning is independently observed despite these passes.

Filter relevant dependencies were proved byte-identical between0808ad8 anda9b20b0 using source slices: common text/key/scalars through identity declaration SHA256 `28cbb5d17c00a1c464394f363577aaf342c56e82ba290021f945faad408fe71d`; operations constraint/query block SHA256 `ecb74056a7f55a06f8af646b0dfc52b74c9ba5d3967d18e2ade8ccbdf827cc48`. Offer/match output revision does not invalidate this input/filter finding.

## Commands/results

Review HEAD320d97b; candidate source/test hashes below:

- `sh scripts/runtime-npm.sh run test:contracts -- catalog-filter v4-offer-matches`: exit0; **2 files/32 tests** =27filter+5newcontract.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit1 solely missing concurrent catalog-engine module and consequent implicit-any diagnostics in its RED test. No filter diagnostic; not a reason for this rejection.
- Existing Node24 direct dotted-key warning probe: exit0; retained1 item, fixed sponsorship warning safe=true, interpolated constraint warning safe=false.
- Existing Node24 independent operator/negation/coverage probe: exit0; **18 assertions** passed.
- `git diff --check 0808ad8^ 0808ad8`: exit0.

SHA256 filter source `8f87d3def12fb4f74deedc64f5bc48a3f75e2bdf59b87a119c57acac05be54a8`; test `c9e7ad055ca08c8c94c85f709f5de1ebd331965c84cafeea87746d1cc6f22410`.

No source/test/config/audit/ledger writes, installs, external calls or deployment.
