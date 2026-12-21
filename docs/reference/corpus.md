# Corpus and data policy

ParityXR indexes documentation from several upstream sources. The repository
contains the indexing tools, the query servers, and a metadata-only link catalog.
It does **not** redistribute upstream documentation bodies.

This page describes the 2026-12-20 snapshot and the rules for building your own
local index.

## Snapshot

- Total indexed documents: **5,965**
- Source snapshot date: **2026-12-20**
- Index format: SQLite FTS5
- Local-only artifacts: `knowledge/corpus/`, `knowledge/manifest*.jsonl`,
  `knowledge/index.sqlite`, `knowledge/index.json`

## Bundled OpenXR starter

`data/openxr-starter.sqlite` is the only documentation payload distributed with
the package. It contains one document, the official
[OpenXR API Reference Pages](https://registry.khronos.org/OpenXR/specs/1.1/man/html/openxr.html),
under CC-BY-4.0. It is used when no full index is available, so a fresh install
can search OpenXR immediately.

The starter is **not** part of the 5,965-document snapshot below. Its provenance
and SHA-256 are in `data/openxr-starter.json`; rebuild it with
`npm run build:starter` when the full local corpus is present.

## Counts by source

| Source | Documents |
|---|---:|
| Meta Horizon OS documentation | 2,209 |
| PICO developer documentation | 400 |
| Khronos OpenXR generated man pages | 2,219 |
| Khronos OpenXR chapters and extension sources | 275 |
| Khronos OpenXR additional source pages | 5 |
| Official GitHub repositories | 851 |
| Android platform documentation | 4 |
| Godot documentation | 1 |
| WebSpatial documentation | 1 |
| **Total** | **5,965** |

Three of the five OpenXR supplemental entries reuse a `man/` path. A raw
path-based count therefore reports 2,222 `man/` entries, while the official
generated-man-page manifest contains 2,219 pages.

## Counts by namespace

GitHub entries are assigned to the namespace of the platform they belong to, so
namespace totals are larger than the per-source documentation totals.

| Namespace | Documents |
|---|---:|
| `meta` | 2,726 |
| `openxr` | 2,500 |
| `pico` | 735 |
| `android` | 4 |
| **Total** | **5,965** |

A local `visionos` namespace is available after importing a user-supplied
`visionOS-Reference` directory; it is intentionally excluded from this snapshot
and from the npm package.

## Optional visionOS reference

A user-supplied `visionOS-Reference` library can be imported as an optional
`visionos` namespace; it is not part of the 5,965-document snapshot and is not
redistributed. The importer produces a local manifest and normalized Markdown
under `knowledge/corpus/visionos/`, both ignored by git:

```bash
node scripts/import-visionos.mjs --source /path/to/visionOS-Reference
node knowledge/build-index.mjs \
  --manifest knowledge/manifest-visionos.jsonl \
  --out knowledge/visionos-index.sqlite \
  --summary knowledge/visionos-index.json
```

Then use `docs_search(namespace="visionos")` or set `PARITYXR_INDEX` to that
index. See [visionos.md](visionos.md) for the source layout, licensing rules,
counts, and the Xcode toolchain route.

## Manifest format

The index is built from one or more JSONL manifests. Each line is an object:

```json
{
  "id": "openxr:chapters/api_initialization.adoc",
  "source": "khronos",
  "namespace": "openxr",
  "engine": "spec",
  "url": "https://github.com/KhronosGroup/OpenXR-Docs/blob/main/specification/sources/chapters/api_initialization.adoc",
  "path": "chapters/api_initialization.adoc",
  "title": "api_initialization",
  "version": "1.1.65",
  "updated_at": "",
  "fetched_at": "2026-12-04T12:37:38.643Z",
  "chars": 26259,
  "hash": "sha256-of-the-file",
  "file": "knowledge/corpus/openxr/api_initialization.md"
}
```

Required for indexing: `id`, `file`. The builder uses `source`, `namespace`,
`engine`, `url`, `path`, `title`, `version`, `updated_at`, `fetched_at`, `chars`,
and `hash` when present.

Frontmatter delimited by `---` at the top of a corpus file is stripped before the
body is indexed.

## Building an index

```bash
# Full corpus (all knowledge/manifest*.jsonl)
node knowledge/build-index.mjs

# One manifest, custom output
node knowledge/build-index.mjs \
  --manifest <manifest.jsonl> \
  --out <index.sqlite> \
  --summary <index.json>
```

The CLI is also exposed as `parityxr-index` when the package is installed.

## Crawlers in this repository

The repository contains the tooling used to build the snapshot:

| Script | Purpose |
|---|---|
| `knowledge/crawl-openxr.mjs` | Fetch OpenXR specification sources from `KhronosGroup/OpenXR-Docs`. |
| `knowledge/crawl-openxr-man.mjs` | Fetch generated OpenXR man pages. |
| `knowledge/crawl-ext-full.mjs` | Fetch full extension source material. |
| `knowledge/crawl-gapfill.mjs` | Fill specific OpenXR source gaps. |
| `knowledge/crawl-loader-release.mjs` | Fetch OpenXR loader release notes. |
| `knowledge/crawl-pico.mjs` | Crawl the PICO developer portal. |
| `knowledge/crawl-pico-urls.mjs` | Enumerate PICO portal URLs. |
| `knowledge/crawl-github.mjs` | Fetch selected official GitHub repositories with license gating. |
| `knowledge/crawl-android.mjs` | Fetch the Android platform pages. |
| `knowledge/classify-licenses.mjs` | Classify repository licenses for the store/link split. |
| `knowledge/audit-integrity.mjs` | Verify every manifest entry against its file and hash. |
| `knowledge/coverage.mjs` | Recompute `coverage.json` / `coverage.md`. |
| `knowledge/export-link-catalog.mjs` | Export the metadata-only link catalog. |
| `knowledge/verify-meta.mjs` | Verify Meta manifest entries. |

The Meta documentation pages in the snapshot were imported with a separate local
workflow. **This repository does not include a Meta crawler**, so the Meta portion
of the corpus cannot be rebuilt end-to-end from the checked-in scripts alone.

## Licensing and redistribution

- The project code is Apache-2.0.
- Upstream documentation remains under its own terms. See
  [ATTRIBUTION.md](../../ATTRIBUTION.md).
- GitHub repositories are split into `store` and `link-only` groups using the
  recorded SPDX identifier. Proprietary, missing, or unclassified licenses remain
  link-only.
- The corpus, manifests, and index are gitignored and excluded from the npm
  package and Docker image.
- The distributable link catalog (`knowledge/catalog/`) contains URLs, titles,
  hashes, and indexing metadata, but no document bodies.

## Known gaps and limitations

- PICO's full documentation tree has not been enumerated; coverage is partial.
- The OpenXR core chapter `chapters/preamble.adoc` is not in the local corpus.
- Android coverage is limited to four platform pages.
- Meta, PICO, and Android upstream terms have not been reviewed or re-licensed in
  this repository; treat the local corpus as an internal index and verify terms
  before redistributing it.
- Versions are mixed. PICO entries include `6.3.x`, `3.4.0`, `latest`, and
  unversioned pages; OpenXR is primarily `1.1.65` with a loader release-note
  snapshot. Filter by the `version` field only when you know the exact value.
- The bundled GitHub entries include metadata and, for permissively licensed
  repositories, local text. Link-only entries are stubs.

## Verification

With the full local corpus present:

```bash
node knowledge/build-index.mjs
node knowledge/audit-integrity.mjs
node knowledge/search.mjs --stats
```

The audit should report the same number of verified entries as manifests, with
zero missing files, zero hash mismatches, and zero orphan corpus files.
