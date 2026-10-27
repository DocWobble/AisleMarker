# Public submission material inventory (preparation only)

Read-only inventory from `docs/SUBMISSION.md`, `docs/RELEASE_READINESS.md`,
`docs/v4/freeze/manifest.json`, the portable package manifest/README, and the
argument and public-preflight portion of `scripts/package_plugin.py`. This is
not T15 acceptance, a public verification, or a submission gate verdict.

| Requirement / evidence | Local artifact and observed state | Provenance / limit | Smallest external input needed |
|---|---|---|---|
| Publisher identity | `submission/aislemarker/plugin.json` has `author.name` and `extensions.com.openai.interface.developerName`, both `William O’Brien`. Present as supplied metadata; no verification receipt is listed. | `docs/SUBMISSION.md` explicitly says supplied values are not independently verified publisher/legal identity. `package_plugin.py` public mode requires both names but does not verify identity. | Authorized publisher identity verification/attestation in the publisher account, with its resulting receipt. |
| Domain control | `submission/aislemarker/plugin.json` points to `https://aislemarker.xyz`; `docs/SUBMISSION.md` lists identity/domain attestations as incomplete. No attestation artifact is identified in the inspected materials. | URL is present; domain ownership/control is not established by package metadata. | Authorized publisher account and completion of the portal's domain challenge; retain the portal result. |
| Hosted demo | `dist/review-demo/` is described in `docs/SUBMISSION.md` as a local public-list browser segment. `submission/aislemarker/plugin.json` has no `review.demo_recording_url`. | Existing segment is explicitly not the required hosted video containing the actual ChatGPT interaction. Public preflight requires a hosted HTTPS demo URL. | Hosted recording URL showing the ChatGPT workflow. |
| Tool/skill scan | Frozen client package and development archive are listed in `docs/v4/freeze/manifest.json`; `dist/aislemarker-v4-development.zip` is the recorded deterministic offline archive. No portal tool/skill scan result path is identified. | Manifest says the archive is offline development only and portal scans are separate gates. `docs/RELEASE_READINESS.md` says successful portal tool/skill scans remain pending. | Authorized publisher portal upload of the candidate, then the portal-generated tool and skill scan results for that saved version. |
| Attestations | `submission/aislemarker/plugin.json` contains commerce declaration and US publication country. No developer/domain attestation result artifact is identified. | These package declarations do not establish publisher identity or domain control; `docs/SUBMISSION.md` says no publisher verification or approval is claimed. | Complete required developer and domain attestations through the authorized publisher account and retain portal receipts. |
| Reviewer cases and results | `submission/aislemarker/plugin.json` contains five positive and three negative `review.test_cases`. `docs/SUBMISSION.md` links `docs/release-oracle/reviewer-cases-current.json`. | Cases/rehearsals are present, but docs say they do not replace running them against the saved portal version after scans. The linked record describes development-connection rehearsals, not v4 portal review. | Portal-saved candidate/version after scans, then its reviewer execution/result record. |
| Current public package preflight | `scripts/package_plugin.py` public CLI requires publisher/author names, category, country decision, contained listing images, HTTPS website/support/privacy/terms/MCP URLs, `review.demo_recording_url`, and exactly five positive plus three negative cases; unless `--offline --development`, it performs live URL checks. | The CLI source is present. No public archive/preflight result is cited; `--offline` is development-only and cannot bypass public verification. | Supply verified publisher values and hosted demo URL, then run public preflight against the final candidate with live endpoints available. |

## Frozen-package collision to account for

`docs/v4/freeze/manifest.json` hashes `submission/aislemarker/plugin.json`,
`submission/aislemarker/mcp.json`, `submission/aislemarker/README.md`, listing
assets, skill instructions and generated command references. The package README
states these client bytes are frozen. Public preparation nevertheless needs
verified publisher identity values and a `review.demo_recording_url` in
`plugin.json`; the current package has supplied names and no demo URL. This
inventory records the collision only and does not authorize changing or
unfreezing any client file.

The archive entry `dist/aislemarker-v4-development.zip` and its manifest hash
are frozen snapshot provenance, not a public artifact. The file is explicitly
described as deterministic offline development output with no production-v4,
host, human-visit, publisher, portal-scan, or approval proof.

## Owner clarification (2026-10-27)

The hosted reviewer demo URL must be permanent, rather than an expiring product-list URL, and setting it belongs at the final packaging step. Record the resulting hosted HTTPS recording URL and public preflight observation when available. This clarification concerns reviewer demo hosting; source-derived product lists retain their original expiry policy. No URL or verified-hosting receipt has been supplied or created by this inventory.
