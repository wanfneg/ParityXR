<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="ParityXR: local-first XR documentation, searchable through MCP" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/wanfneg/ParityXR/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wanfneg/ParityXR/ci.yml?branch=main&style=flat-square&label=CI" alt="CI status"></a>
  <a href="https://www.npmjs.com/package/parityxr"><img src="https://img.shields.io/npm/v/parityxr?style=flat-square&labelColor=101820&color=1F5EFF" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-1F5EFF?style=flat-square" alt="Apache-2.0 license"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/node-%3E%3D22.13-101820?style=flat-square" alt="Node.js 22.13 or newer"></a>
  <a href="https://modelcontextprotocol.io"><img src="https://img.shields.io/badge/MCP-2026--07--28-D9902F?style=flat-square" alt="MCP protocol 2026-07-28"></a>
</p>

<p align="center">
  <strong>Local-first XR documentation. Searchable through MCP.</strong><br>
  SQLite FTS5 · four namespaces · six tools · stdio and Streamable HTTP
</p>

ParityXR indexes XR development documentation on your machine and exposes it
through the Model Context Protocol. It keeps Meta, PICO, Khronos OpenXR, and
Android results in separate namespaces, so a cross-platform answer can cite each
platform instead of blending them together.

The npm package includes a **one-document OpenXR starter index** under
CC-BY-4.0, so OpenXR search works immediately after install. The full 5,965-document
snapshot is built locally and is never redistributed.

> **Release status:** Available on npm as
> [`parityxr`](https://www.npmjs.com/package/parityxr). The package includes the
> OpenXR starter index; use `PARITYXR_INDEX` for the full local corpus.

## Quick start

### From npm

```bash
npx -y parityxr-search "xrCreateInstance" --limit 3
npx -y parityxr
```

The search command uses the bundled OpenXR starter index. `npx -y parityxr` starts
the stdio MCP server. Set `PARITYXR_INDEX` to a full local index for Meta, PICO,
Android, or the complete snapshot.

### From source

```bash
git clone https://github.com/wanfneg/ParityXR.git
cd ParityXR
npm ci
node knowledge/search.mjs --index data/openxr-starter.sqlite "xrCreateInstance" --limit 3
```

The bundled starter index answers this query without any extra setup:

```text
query: xrCreateInstance

[1] OpenXR API Reference Pages  (openxr/spec 1.1)
    https://registry.khronos.org/OpenXR/specs/1.1/man/html/openxr.html
    ...xrCreateInstance(3) xrCreateKeyboardSpaceFB(3)...
```

### As an MCP server

```bash
node knowledge/mcp-server.mjs
```

The stdio server uses the bundled starter index when `knowledge/index.sqlite`
does not exist. A typical client entry:

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
    }
  }
}
```

For Claude Desktop, Cursor, VS Code, direct HTTP, and the optional `fold`
gateway, see [docs/mcp-clients.md](docs/mcp-clients.md).

## Architecture

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.svg">
    <img src="assets/architecture-light.svg" alt="ParityXR architecture: MCP client to stdio or HTTP server to the knowledge service and SQLite FTS5 index, with an optional fold gateway" width="100%">
  </picture>
</p>

The knowledge service is a Node process with no runtime dependencies; it reads a
SQLite FTS5 database. The optional `fold` gateway is an external Go binary and is
not bundled. Meta/PICO upstream shims are optional and are not available in the
default Windows setup.

## What is indexed

The full snapshot contains **5,965 documents** (2026-12-20):

| Source | Documents |
|---|---:|
| Meta Horizon OS documentation | 2,209 |
| PICO developer documentation | 400 |
| Khronos OpenXR chapters, man pages, and notes | 2,499 |
| Official GitHub repositories | 851 |
| Android platform documentation | 4 |
| Godot and WebSpatial | 2 |
| **Total** | **5,965** |

Index namespaces differ because GitHub entries are folded into namespaces:
`meta` 2,726 / `pico` 735 / `openxr` 2,500 / `android` 4.

The **bundled OpenXR starter** is separate: one document, the official OpenXR API
Reference Pages, CC-BY-4.0. It is the only documentation body distributed with
the package. See [docs/reference/corpus.md](docs/reference/corpus.md) and
[data/README.md](data/README.md).

## Tools

| Tool | Use | Arguments |
|---|---|---|
| `docs_search` | Search all namespaces. | `query`, `namespace`, `engine`, `version`, `limit` |
| `meta_docs_search` | Search `meta` only. | `query`, `engine`, `version`, `limit` |
| `pico_docs_search` | Search `pico` only. | `query`, `engine`, `version`, `limit` |
| `openxr_docs_search` | Search `openxr` only. | `query`, `engine`, `version`, `limit` |
| `docs_fetch` | Fetch a full document by id, path, or URL. | `key` |
| `docs_stats` | Count documents by namespace and engine. | none |

`limit` defaults to 8 and is capped at 20. `engine` and `version` are exact-match
filters. Full schemas, result shapes, and error behavior are in
[docs/reference/tools.md](docs/reference/tools.md).

A typical answer flow is search, fetch, cite:

1. `docs_search("surface swapchain must be zero", namespace="openxr", limit=5)`
2. `docs_fetch("<id-from-search>")`
3. Answer with the returned title, URL, namespace, and version.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PARITYXR_INDEX` | full index if present, otherwise the OpenXR starter | Select a full local index. |
| `PARITYXR_HOST` | `127.0.0.1` | HTTP bind address. |
| `PARITYXR_PORT` | `8093` | HTTP port. |
| `PARITYXR_AUTH_TOKEN` | empty | Optional bearer token for `POST /mcp`. |
| `PARITYXR_CORS_ORIGIN` | empty | Optional CORS response origin. |
| `PARITYXR_MAX_BODY_BYTES` | `8388608` | HTTP request body limit. |

The full list, precedence rules, Docker notes, and Windows caveats are in
[docs/reference/configuration.md](docs/reference/configuration.md).

## Data and licensing

- Project code is Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
- The bundled OpenXR starter index is CC-BY-4.0. See [data/README.md](data/README.md).
- Meta, PICO, Android, and other upstream documentation remain under their own
  terms. The full corpus and index are local build artifacts.
- The distributable link catalog contains metadata only.
- Source-by-source attribution and the store/link-only policy are in
  [ATTRIBUTION.md](ATTRIBUTION.md).

## Development

| Command | What it does |
|---|---|
| `npm run check` | Syntax checks and relative Markdown link checks. |
| `npm test` | Fixture stdio/HTTP tests plus starter-index integrity. |
| `npm run test:corpus` | Four full-corpus integration tests; requires `knowledge/index.sqlite`. |
| `npm run build:starter` | Rebuild the redistributable OpenXR starter index. |
| `npm run verify:distribution` | Assert the npm tarball contains no full corpus or manifests. |
| `node knowledge/build-index.mjs` | Build a full index from local manifests. |
| `node knowledge/audit-integrity.mjs` | Verify manifest hashes and orphan files. |

CI runs on Node 22.x and 24.x. The test suite does not need the private corpus.
See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and corpus
rules.

## Project layout

```text
knowledge/        MCP servers, index builder, search, crawlers, catalog
data/             Bundled OpenXR starter index and provenance
scripts/          Startup, verification, fixture and release checks
docs/             Client guides, reference, architecture, release notes
test/fixtures/    Synthetic corpus used by CI
skills/           Optional agent skill definitions
```

## Contributing and security

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [SECURITY.md](SECURITY.md)
- [CHANGELOG.md](CHANGELOG.md)

## Acknowledgments

ParityXR indexes documentation published by Meta, PICO, The Khronos Group,
Android, Godot, WebSpatial, and official GitHub repositories. Their authors and
maintainers retain all rights to their documentation. See
[ATTRIBUTION.md](ATTRIBUTION.md).
