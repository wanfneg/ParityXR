# ParityXR

[![CI](https://github.com/wanfneg/ParityXR/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/wanfneg/ParityXR/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22.13-339933.svg)](package.json)

**A local-first MCP knowledge service for VR/XR documentation.** ParityXR indexes
Meta Horizon OS, PICO, Khronos OpenXR, Android, and selected official GitHub
documentation into a SQLite FTS5 database, then exposes it through six MCP tools
over stdio or Streamable HTTP.

> **Release status:** `0.1.0` source preview. The npm package metadata and
> publishing checks are prepared, but `parityxr` has not been published to npm
> yet. Install from source for now.

## Why ParityXR

- **Local and inspectable.** Search runs against a SQLite index on your machine;
  no hosted service is required.
- **Explicit namespaces.** Results are separated into `meta`, `pico`, `openxr`,
  and `android`, so a cross-platform answer can cite each platform separately.
- **Search, then fetch.** `docs_search` returns ranked snippets; `docs_fetch`
  returns the full local text for exact API behavior.
- **Flexible transport.** Use the stdio server directly, or run the Streamable
  HTTP server and connect through an optional `fold` gateway.
- **Data-aware.** The repository ships tooling and a metadata-only link catalog,
  not upstream documentation bodies. See [ATTRIBUTION.md](ATTRIBUTION.md).

## Features

- Six MCP tools: `docs_search`, `meta_docs_search`, `pico_docs_search`,
  `openxr_docs_search`, `docs_fetch`, and `docs_stats`.
- SQLite FTS5 search with trigram tokenization and BM25 ranking.
- Four data namespaces: `meta`, `pico`, `openxr`, `android`.
- Exact-match filters for `engine` and `version`.
- stdio and Streamable HTTP (POST-only `/mcp`) transports.
- Optional `fold` gateway federation; Meta/PICO shims are optional and not
  bundled.
- Corpus import and audit tools for OpenXR, PICO, GitHub, and Android sources.
- A deterministic synthetic fixture for CI and a working local demo.

## Architecture

```text
MCP client (Claude Desktop, Cursor, VS Code, ...)
        |
        +-- stdio ------------------------------------+
        |                                             |
        +-- Streamable HTTP :8093/mcp --> knowledge --+
                                                      |
                                              SQLite FTS5 index
                                                      ^
                                                      |
                                      manifests + local corpus
                                      (built locally, not shipped)

Optional:
MCP client --> fold gateway :8080/mcp --> knowledge :8093/mcp
                                       --> meta shim  :8091/mcp
                                       --> pico shim  :8092/mcp
```

The repository does not include `fold`, `fold-stdio`, Meta/PICO shims, upstream
documentation bodies, upstream manifests, or a prebuilt index.

## Requirements

- Node.js **22.13 or newer** (the index uses the built-in `node:sqlite` module).
- An existing ParityXR SQLite index, or a local corpus and manifest to build one.
- Optional: a `fold` binary for gateway federation.
- Optional: `fold-stdio`, `metavr`, and `pico-cli` for the Meta/PICO upstream
  shims. These are not available on Windows in this repository's current setup.

## Installation

### From source (recommended for now)

```bash
git clone https://github.com/wanfneg/ParityXR.git
cd ParityXR
npm ci
```

### npm

The package is prepared for publication but is not on npm yet. Once released:

```bash
npm install -g parityxr
# or
npx -y parityxr --help
```

## Data setup

ParityXR ships **code and metadata**, not the documentation corpus. A fresh clone
has no index. Choose one of these paths:

### 1. Try the synthetic fixture (source checkout)

```bash
npm run build:fixture
node knowledge/search.mjs --index test/fixtures/index.sqlite "sample fixture"
```

This builds a four-document index from `test/fixtures/` and should return one
result for each namespace.

### 2. Build from your own corpus

Put your manifest and corpus files under paths referenced by the manifest, then:

```bash
node knowledge/build-index.mjs --manifest <manifest.jsonl> --out <index.sqlite>
```

The manifest format and the local corpus policy are documented in
[docs/reference/corpus.md](docs/reference/corpus.md). The repository does not
redistribute upstream documentation; see [ATTRIBUTION.md](ATTRIBUTION.md).

## Quick start

### stdio MCP server

```bash
node knowledge/mcp-server.mjs --index test/fixtures/index.sqlite
```

The process speaks newline-delimited JSON-RPC on stdin/stdout and is intended to
be launched by an MCP client. A typical client entry:

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/ParityXR/test/fixtures/index.sqlite"
      }
    }
  }
}
```

See [docs/mcp-clients.md](docs/mcp-clients.md) for Claude Desktop, Cursor, VS Code,
and HTTP examples.

### Direct HTTP server

PowerShell:

```powershell
$env:PARITYXR_INDEX = "test/fixtures/index.sqlite"
$env:PARITYXR_AUTH_TOKEN = "replace-with-a-secret"
node knowledge/http-server.mjs --port 8093
```

bash/zsh:

```bash
PARITYXR_INDEX=test/fixtures/index.sqlite \
PARITYXR_AUTH_TOKEN=replace-with-a-secret \
node knowledge/http-server.mjs --port 8093
```

Endpoint: `http://127.0.0.1:8093/mcp`. Health: `http://127.0.0.1:8093/health`.

The HTTP server binds to loopback by default. `PARITYXR_AUTH_TOKEN` protects only
`POST /mcp`; it does not protect `/health` and is not enforced by `fold`.

### CLI search

```bash
node knowledge/search.mjs --index test/fixtures/index.sqlite "sample fixture" --limit 4
```

## Usage example

A typical answer flow is search, fetch, then cite:

1. `docs_search("surface swapchain must be zero", namespace="openxr", limit=5)`
2. `docs_fetch("<id-from-search>")`
3. Answer with the returned title, URL, and version.

The MCP server never invents citations: `docs_search` returns the `url`,
`namespace`, `engine`, and `version`, and `docs_fetch` returns the local text.

## Tools

| Tool | Purpose | Key arguments |
|---|---|---|
| `docs_search` | Search all four namespaces. | `query`, `namespace`, `engine`, `version`, `limit` |
| `meta_docs_search` | Search only `meta`. | `query`, `engine`, `version`, `limit` |
| `pico_docs_search` | Search only `pico`. | `query`, `engine`, `version`, `limit` |
| `openxr_docs_search` | Search only `openxr`. | `query`, `engine`, `version`, `limit` |
| `docs_fetch` | Fetch a full document by id, path, or URL. | `key` |
| `docs_stats` | Show counts by namespace and engine. | none |

`limit` defaults to 8 and is capped at 20. `engine` and `version` are exact-match
filters, not globs. Full schemas, response shapes, and error behavior are in
[docs/reference/tools.md](docs/reference/tools.md).

Through the optional `fold` gateway, the same tools are exposed as
`vr__docs_search`, `vr__meta_docs_search`, `vr__pico_docs_search`,
`vr__openxr_docs_search`, `vr__docs_fetch`, and `vr__docs_stats`.

## Configuration

| Variable | Default | Scope |
|---|---|---|
| `PARITYXR_INDEX` | `knowledge/index.sqlite` | Both knowledge servers. |
| `PARITYXR_HOST` | `127.0.0.1` | HTTP server bind address. |
| `PARITYXR_PORT` | `8093` | HTTP server port. |
| `PARITYXR_AUTH_TOKEN` | empty (disabled) | Bearer token for `POST /mcp` on the direct HTTP server. |
| `PARITYXR_CORS_ORIGIN` | empty | Optional CORS response origin. |
| `PARITYXR_MAX_BODY_BYTES` | `8388608` | HTTP request body limit. |

See [docs/reference/configuration.md](docs/reference/configuration.md) for the
complete list, including gateway and startup-script variables.

## Corpus status

Snapshot: **5,965 documents** (2026-12-20).

| Source | Documents |
|---|---:|
| Meta Horizon OS documentation | 2,209 |
| PICO developer documentation | 400 |
| Khronos OpenXR (chapters, man pages, notes) | 2,499 |
| Official GitHub repositories | 851 |
| Android platform documentation | 4 |
| Other (Godot, WebSpatial) | 2 |
| **Total** | **5,965** |

Index namespaces differ because GitHub entries are folded into namespaces:
`meta` 2,726 / `pico` 735 / `openxr` 2,500 / `android` 4. The corpus status,
known gaps, and data policy are documented in
[docs/reference/corpus.md](docs/reference/corpus.md).

## Project layout

```text
knowledge/        MCP servers, SQLite index, search, crawlers, catalog, records
scripts/          startup, verification, fixture tests, release checks
docs/             client guides, reference, architecture, release notes
test/fixtures/    synthetic fixture used by CI and the demo
skills/           optional agent skill definitions
dsh/              optional DSH client fragment
```

## Development and testing

> These commands apply to a source checkout. The npm package ships the runtime,
> documentation, and catalog metadata, not the test scripts or fixtures.

| Command | What it does |
|---|---|
| `npm run check` | Syntax checks and relative Markdown link checks. |
| `npm test` | Build and test the synthetic fixture. No corpus required. |
| `npm run test:corpus` | Four full-corpus integration tests (requires `knowledge/index.sqlite`). |
| `npm run build:fixture` | Rebuild `test/fixtures/index.sqlite`. |
| `npm run verify:distribution` | Assert the npm tarball contains no corpus, manifests, or index. |
| `node knowledge/build-index.mjs` | Build the full index from local manifests. |
| `node knowledge/audit-integrity.mjs` | Verify manifest hashes and orphan files. |
| `npm run start:mcp:http` | Start the HTTP MCP server. |
| `npm run start:knowledge` | Start the knowledge service plus `fold` gateway (requires `fold`). |

CI runs on Node 22.x and 24.x. See [CONTRIBUTING.md](CONTRIBUTING.md) for the
development workflow and corpus rules.

## Data, licensing, and attribution

- Project code is licensed under the [Apache License 2.0](LICENSE).
- Upstream documentation remains subject to its own terms. The corpus and index
  are local build artifacts and are not redistributed.
- The distributable link catalog contains metadata only.
- Source-by-source attribution and the store/link-only policy are in
  [ATTRIBUTION.md](ATTRIBUTION.md).

## Contributing

Issues and pull requests are welcome. Read
[CONTRIBUTING.md](CONTRIBUTING.md) and
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before contributing. For security
reports, follow [SECURITY.md](SECURITY.md).

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

## Acknowledgments

ParityXR indexes documentation published by Meta, PICO, The Khronos Group,
Android, Godot, WebSpatial, and official GitHub repositories. Their authors and
maintainers retain all rights to their documentation. See
[ATTRIBUTION.md](ATTRIBUTION.md).
