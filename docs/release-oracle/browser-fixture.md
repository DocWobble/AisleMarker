# Local compiled-Worker browser fixture

From `runtime/`, start the runner in a terminal:

```sh
node scripts/oracle-browser.ts
```

It serves `http://127.0.0.1:8789/amzn/FIXTURE_PUBLIC_0001` with the compiled `dist/runtime/worker.mjs`, after applying every SQL migration to an ephemeral local D1 database and seeding one publication. It prints only the fixture URL and SHA-256 of the bundle. Open the URL in a browser while the command remains running; press Ctrl-C to stop it.

The seed contains clearly marked `TEST FIXTURE` values, hostile markup in title, description, source and specification fields, a quote-breaking attribute payload, and attacker-hosted image URLs. It has a future original expiry. The configured affiliate tag is `testfixture-20`; the worker derives the Amazon link from the selected ASIN. `LIVE_REQUESTS=false`, zero request caps, and Miniflare’s outbound-service stub prevent provider traffic. No production database, Worker, credentials, or merchant endpoint is used.

Before starting, rebuild the bundle after any `runtime/src` or generated `dist/runtime/assets.json` changes. The runner compares modification times and refuses a stale compiled entrypoint. Browser inspection should verify the page loads, hostile strings render as text, no injected script runs (`document.documentElement.dataset.oracleExecuted` stays unset), and attacker image hosts are absent from rendered `src` attributes. This fixture makes no claim about a live deployment or production browser pass.
