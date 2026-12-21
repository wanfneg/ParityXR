# MCP tool reference

ParityXR exposes 20 tools over MCP: six documentation tools and fourteen VR
development tools. The same tools are available through the stdio server, the
direct HTTP server, and the optional `fold` gateway.

The fourteen VR development tools are documented in [vr-tools.md](vr-tools.md):
seven decision tools plus `vr_toolchain`, `vr_guide`, `vr_setup`, `vr_verify`,
`vr_learn`, `vr_project_audit`, and `vr_doctor`. Official-tool setup and routing are documented in
[official-tooling.md](official-tooling.md); user-controlled workflows are in
[prompts.md](prompts.md). This page covers the six documentation tools.

## Namespaces and sources

`namespace` is a data field stored in the index. The standard values are:

| Namespace | Contents |
|---|---|
| `meta` | Meta Horizon OS pages and Meta-related GitHub entries. |
| `pico` | PICO developer pages, pico-cli pages, and PICO-related GitHub entries. |
| `openxr` | Khronos OpenXR specification sources, generated man pages, and related entries. |
| `android` | Android platform pages. |
| `visionos` | Optional local visionOS-Reference import (not bundled); see [visionos.md](visionos.md). |

GitHub entries are folded into these namespaces; there is no separate `github`
namespace. `engine` is a finer-grained field such as `spec`, `unity`, `unreal`,
`native`, `spatial`, `pico-cli`, `webxr`, `hig`, `swiftui`, `visionos`,
`stepinto-vision`, `repo`, `tool`, or `android`.

## Common search arguments

| Argument | Type | Required | Notes |
|---|---|---|---|
| `query` | string | yes | Natural-language or API query. |
| `namespace` | string | no | `meta`, `pico`, `openxr`, `android`, or `visionos` (if imported). Available on `docs_search` only. |
| `engine` | string | no | Exact-match engine filter. |
| `version` | string | no | Exact-match version filter. Empty versions are not matched by a non-empty filter. |
| `limit` | integer | no | 1–20; default 8. |

`engine` and `version` are exact string comparisons, not globs. A query of
`version: "6.3.x"` matches only entries whose stored version is literally
`6.3.x`; it does not match `6.3.0` or `latest`.

## `docs_search`

Search all namespaces.

```json
{
  "name": "docs_search",
  "arguments": {
    "query": "surface swapchain must be zero",
    "namespace": "openxr",
    "limit": 5
  }
}
```

Result: an array of objects (illustrative; ids and scores depend on your index):

```json
[
  {
    "id": "openxr:man/html/XrSwapchainCreateInfo.html",
    "title": "XrSwapchainCreateInfo",
    "namespace": "openxr",
    "engine": "spec",
    "version": "1.1",
    "url": "https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrSwapchainCreateInfo.html",
    "path": "man/html/XrSwapchainCreateInfo.html",
    "updated_at": "",
    "chars": 1234,
    "score": -1.23,
    "snippet": "...320-character snippet..."
  }
]
```

The actual `chars` value is the indexed body length; `score` is the FTS5 BM25
score (lower is better). The body is omitted from search results; use
`docs_fetch` for the full text.

## `meta_docs_search`, `pico_docs_search`, `openxr_docs_search`

Convenience wrappers around `docs_search` with a fixed namespace. They accept
`query`, `engine`, `version`, and `limit`, but not `namespace`.

## `docs_fetch`

Fetch a bounded window of one document by exact `id`, `path`, or `url`.

```json
{
  "name": "docs_fetch",
  "arguments": {
    "key": "openxr:man/html/XrSwapchainCreateInfo.html",
    "maxChars": 20000,
    "offset": 0
  }
}
```

Resolution is exact string equality, tried in this order: `id`, `path`, `url`.
There is no fuzzy or prefix matching. If no row matches, the tool returns an
`isError: true` result with `Document not found: <key>`. A missing `key`, or an
`offset` past the end of the document, returns an actionable error instead of an
empty successful body.

`maxChars` defaults to 20,000 (clamped to 1,000–200,000); `offset` defaults to 0.
The response includes the `body` window plus `id`, `title`, `namespace`, `engine`,
`version`, `url`, `path`, `updated_at`, `fetched_at`, and `chars`. `chars` is the
indexed body length; `totalChars` is the current body length. `truncated` and
`nextOffset` make continuation explicit. Continue with `offset: nextOffset` when
`truncated` is true.

## `docs_stats`

Returns corpus counts:

```json
{
  "total": 5965,
  "byNamespace": [
    { "namespace": "meta", "n": 2726 },
    { "namespace": "openxr", "n": 2500 },
    { "namespace": "pico", "n": 735 },
    { "namespace": "android", "n": 4 }
  ],
  "byEngine": [
    { "engine": "spec", "n": 2499 },
    { "engine": "unity", "n": 1339 }
  ]
}
```

The exact numbers depend on the index you build. A fresh install that falls back
to the bundled OpenXR starter reports `total: 1` with namespace `openxr`.

## Search behavior

- The index uses SQLite FTS5. The builder tries the `trigram` tokenizer and falls
  back to `unicode61` if trigram is unavailable.
- Query terms are stripped of control characters and common punctuation. Terms
  shorter than two characters are ignored.
- FTS matching first tries all terms with `AND`, then `OR`, then a `LIKE` lookup
  for the whole query, then per-term `LIKE` fallbacks.
- Results are ranked with `bm25(docs_fts, 0.0, 2.0, 1.0)`.
- Snippets are a 320-character window around the best term cluster.
- Search has no pagination or cursor. `docs_fetch` uses explicit `offset` /
  `nextOffset` windowing for large bodies.

## Transport and protocol

- stdio: newline-delimited JSON-RPC on stdin/stdout.
- HTTP: `POST /mcp` with JSON-RPC. `GET /mcp` returns `405`; SSE is not enabled.
- Supported protocol versions: `2026-07-28`, `2025-11-25`, `2025-06-18`,
  `2025-03-26`, and `2024-11-05`.
- If a client requests an unknown version, the server negotiates `2026-07-28`.
- The HTTP server echoes or assigns an `mcp-session-id` header but stores no
  per-session state; requests are handled independently.

## Errors

Tool failures are returned as MCP tool results with `isError: true` and a text
message, not as JSON-RPC transport errors. Examples:

- `Document not found: <key>`
- `Unknown tool: <name>`
- `Index not found: <path>...` at process startup (the server exits).

## Tool names through the gateway

The optional `fold` gateway prefixes the knowledge namespace:

```text
vr__docs_search
vr__meta_docs_search
vr__pico_docs_search
vr__openxr_docs_search
vr__docs_fetch
vr__docs_stats
vr__vr_plan
vr__vr_capabilities
vr__vr_compare
vr__vr_checklist
vr__vr_troubleshoot
vr__vr_compatibility
vr__vr_migration
vr__vr_toolchain
vr__vr_guide
vr__vr_setup
vr__vr_verify
vr__vr_learn
vr__vr_project_audit
```

Meta and PICO upstream shims, when available, add `meta__*` and `pico__*` tools.
They are separate from the local knowledge server.
