# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Standard public-project files: Apache-2.0 license, notice, attribution,
  contributing guide, code of conduct, security policy, issue and pull-request
  templates, and CI.
- A synthetic fixture corpus and fixture-based MCP tests that run without the
  private documentation corpus.
- A bundled, CC-BY-4.0 OpenXR API Reference starter index. The servers use it
  when no full index is available, so a fresh npm install can search OpenXR
  immediately.
- Documentation for client setup, configuration, tools, corpus status, and
  release steps.

### Changed

- The npm package is now publishable (`private` removed) and exposes
  `parityxr`, `parityxr-mcp`, `parityxr-http`, `parityxr-index`, and
  `parityxr-search` binaries.
- `knowledge/build-index.mjs` accepts `--manifest`, `--out`, and `--summary`.
- The MCP `serverInfo.name` is now `parityxr` (previously `parityxr-knowledge`).
- The HTTP server uses a constant-time bearer-token comparison.
- `docs_search` enforces the documented `limit` maximum of 20.

### Fixed

- Public documentation no longer contains private machine paths, private
  repository names, or claims that the repository is still private.
- Corpus counts and source/namespace tables now use a single 5,965-document
  snapshot.
- Link-only GitHub stubs describe the project's distribution policy rather than
  asserting an upstream license prohibition.

## [0.1.1] - 2026-12-21

### Changed

- The README and npm installation instructions now reflect the published
  package.
- Release status and npm badge are shown in both English and Chinese READMEs.

## [0.1.0] - 2026-12-20

### Added

- Local-first MCP server for VR/XR documentation with SQLite FTS5 search.
- Six tools: `docs_search`, `meta_docs_search`, `pico_docs_search`,
  `openxr_docs_search`, `docs_fetch`, and `docs_stats`.
- Four data namespaces: `meta`, `pico`, `openxr`, and `android`.
- stdio and Streamable HTTP transports.
- Optional `fold` gateway configuration for federating Meta/PICO documentation
  upstreams.
- Corpus tooling for OpenXR, PICO, GitHub, and Android sources, plus a
  metadata-only link catalog.
- Apache-2.0 licensing and upstream attribution documentation.

[Unreleased]: https://github.com/wanfneg/ParityXR/commits/main
[0.1.1]: https://www.npmjs.com/package/parityxr/v/0.1.1
[0.1.0]: https://www.npmjs.com/package/parityxr/v/0.1.0
