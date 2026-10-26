# T03 private provider protocol preflight

Candidate observed: `479527d144e3d7bbc81ac647bcb8f832de60ed2f`.

This is a local-only compatibility probe of the accepted private SDK and broker. It made no external network calls and changed no accepted source or tests. A temporary Vitest probe file and a temporary include entry in the core test config were removed/restored after execution.

## Observed protocol surface

`ProviderReply` in `runtime/src/providers/types.ts` contains only `{ status, payload }`. `ProviderContext.request` returns that reply to `CatalogProvider.searchPage`. `ProviderBroker.request` in `runtime/src/core/broker.ts` reads the response stream, parses it only with `JSON.parse`, snapshots the cleaned catalog payload, and returns a cleaned catalog payload. It does not return response headers or content type.

The broker cleaner redacts any value whose property key matches `/api.?key|token|secret|authorization|password/i`. Therefore `next_page_token` is always redacted before the private adapter receives it, even when its value is an ordinary opaque continuation string. The response's `Link` header is also unavailable because the adapter receives only `status` and `payload`.

Body handling is JSON-only regardless of `Content-Type`: a `text/plain` response containing valid JSON is accepted and then cleaned; a non-JSON text response fails as `PROVIDER_UNAVAILABLE` before the adapter can parse it.

## Executable probe

A temporary `runtime/test/protocol-preflight.probe.test.ts` called the real `ProviderBroker` with a fake injected `Response` and a custom provider adapter. The fake response had JSON body `{ "next_page_token": "opaque-page-2", "items": [] }`, `Content-Type: application/json`, a `Link` header with `rel="next"`, and `X-Next-Cursor: opaque-header-cursor`. The custom adapter obtained the reply through `context.request` and returned the body token as `ProviderPage.nextCursor`. The probe used the normal test command `sh scripts/runtime-npm.sh run test:core -- protocol-preflight.probe` after temporarily adding only that probe filename to the core Vitest include list. The config was restored afterward.

The adapter portion of the probe was equivalent to:

```ts
const reply = await context.request(request);
const payload = reply.payload as { next_page_token?: unknown };
return {
  items: [],
  nextCursor: typeof payload.next_page_token === 'string' ? payload.next_page_token : null,
  exhausted: false,
};
```

Observed probe output:

```json
{"reply":{"status":200,"payload":{"next_page_token":"[redacted]","items":[]}},"replyKeys":["status","payload"],"page":{"items":[],"nextCursor":"[redacted]","exhausted":false}}
```

The second local probe used `Content-Type: text/plain`. Its observed output was `textPlainJsonPayload={"next_page_token":"[redacted]"}` and `textPlainNonJsonError=PROVIDER_UNAVAILABLE`: a JSON body was parsed, while plain text `page-two-token` failed before the adapter. The temporary probe's expected-value checks passed after matching these outputs; a final intentionally mismatched header assertion made Vitest print the reply object and the missing `headers` key.

## Minimal private SDK change for coordinator judgment

Add a private response-protocol view for trusted catalog adapters that preserves the decoded response and the response metadata needed for pagination, while keeping the existing cleaned payload path for snapshots and safe downstream data. Concretely, the provider-only reply/context should expose the decoded catalog body plus a bounded allowlist of response metadata (at minimum `Link` and `Content-Type`); the adapter can then parse its own JSON continuation field or link relation. Broker snapshots must continue to use `clean`, and normalized native records must continue through `clean` and existing observation validation before entering stored products or public results. Do not exempt all `token`-named values from the general cleaner.

The adapter reply/page/cursor remains server-private. Any continuation string carried into the existing short-lived page cache still needs explicit handling for configured-secret values; this preflight does not validate that storage policy or authorize broader transport changes. No SDK implementation change was made or accepted here.
