# Contributing to ParityXR

Thanks for helping improve ParityXR. This guide covers development setup,
tests, the corpus policy, and the pull-request process.

## Code of conduct and security

- Be respectful. See `CODE_OF_CONDUCT.md`.
- Report vulnerabilities through the process in `SECURITY.md`, not in a public
  issue.

## Requirements

- Node.js **22.13 or newer** (the index uses the built-in `node:sqlite` module).
- npm 10 or newer.
- Git.
- Windows, Linux, and macOS are supported for the stdio/HTTP server.
- The optional `fold` gateway binary is not bundled. The Meta/PICO `fold-stdio`
  shims are also not bundled and are not available on Windows.

## Development setup

```bash
git clone https://github.com/wanfneg/ParityXR.git
cd ParityXR
npm ci
npm run check
npm test
```

`npm test` uses a small synthetic fixture under `test/fixtures/`. It does not
need the private documentation corpus and is the test command used by CI.

To test with your local corpus, build the full index first:

```bash
node knowledge/build-index.mjs
npm run test:corpus
```

The full corpus is not committed. See `docs/reference/corpus.md` and
`ATTRIBUTION.md` before adding or importing documentation.

## Project layout

```text
knowledge/        MCP servers, SQLite index, search, crawlers, corpus metadata
scripts/          startup, verification, tests, and release checks
docs/             client guides, reference, architecture, release notes
test/fixtures/    synthetic fixture used by CI and the demo
skills/           optional agent skill definitions
dsh/              optional DSH client fragment
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run check` | Syntax checks and relative Markdown link checks. |
| `npm test` | Build and test the synthetic fixture. No corpus required. |
| `npm run build:fixture` | Rebuild `test/fixtures/index.sqlite`. |
| `npm run build:starter` | Rebuild the redistributable OpenXR starter index (requires the full local OpenXR corpus). |
| `npm run test:corpus` | Run the four full-corpus integration tests (requires `knowledge/index.sqlite`). |
| `npm run mcp` | Start the stdio MCP server. |
| `npm run start:mcp:http` | Start the HTTP MCP server. |
| `npm run verify:distribution` | Assert that the npm tarball contains no corpus, manifests, or index. |
| `node knowledge/build-index.mjs` | Build the full SQLite index from local manifests. |
| `node knowledge/audit-integrity.mjs` | Verify manifest/file hashes and report orphans. |

## Corpus and licensing rules

- Do **not** commit upstream documentation bodies, scraped page text, or
  proprietary SDK sources. `knowledge/corpus/`, `knowledge/manifest*.jsonl`, and
  `knowledge/index.sqlite` are gitignored local artifacts.
- Do not add a source unless its license/terms are recorded in
  `knowledge/license-report.md`, `knowledge/GITHUB.md`, or `ATTRIBUTION.md`.
- Restricted or unclassified sources must remain link-only.
- Keep attribution notices and source URLs in generated entries.
- Do not add secrets, private repository paths, personal data, or absolute paths
  from your machine to public files.

## Making a change

1. Open an issue for non-trivial changes so the approach can be discussed.
2. Create a branch from `main`.
3. Keep commits focused. Conventional Commit prefixes such as `feat:`, `fix:`,
   `docs:`, `test:`, and `chore:` are preferred.
4. Add or update tests when behavior changes.
5. Update `CHANGELOG.md` for user-facing changes.
6. Run `npm run check`, `npm test`, and, when the full corpus is available,
   `npm run test:corpus`.
7. Open a pull request and complete the checklist in the template.

## Licensing of contributions

Contributions are accepted under the Apache License, Version 2.0. By submitting a
pull request you confirm that you have the right to contribute the code and that
it can be distributed under the project license. No separate CLA is required.

Third-party documentation is not covered by the project license. See
`ATTRIBUTION.md`.
