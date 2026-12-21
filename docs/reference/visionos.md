# visionOS reference import

ParityXR can index a local `visionOS-Reference` library as an optional
`visionos` namespace. The reference is **not bundled or redistributed**: it
contains Apple HIG/SwiftUI/visionOS text and stepinto.vision tutorials whose
copyright remains with the original authors. Import it from a directory the user
already has, and keep the generated corpus local.

## Source layout

A reference directory contains:

```text
visionOS-Reference/
├── catalog.json
├── apple-hig/*.txt
├── swiftui/*.txt
├── visionos/*.txt
├── stepinto-vision/*.txt
├── summaries/*.md
└── README.md / INDEX.md
```

The `.txt` pages start with `TITLE:` and `SOURCE:`. `catalog.json` supplies the
summary, category, tags, and `visionos_relevance`. The importer preserves the
source URL, converts Apple tutorial-data URLs to their human documentation URLs,
and writes normalized Markdown plus a JSONL manifest.

## Import

```bash
# Extract the supplied zip anywhere outside the repository.
node scripts/import-visionos.mjs \
  --source /path/to/visionOS-Reference \
  --manifest knowledge/manifest-visionos.jsonl \
  --corpus knowledge/corpus/visionos
```

Default output paths are `knowledge/manifest-visionos.jsonl` and
`knowledge/corpus/visionos`. Both are covered by `.gitignore`; do not commit the
imported full text.

Build a standalone index:

```bash
node knowledge/build-index.mjs \
  --manifest knowledge/manifest-visionos.jsonl \
  --out knowledge/visionos-index.sqlite \
  --summary knowledge/visionos-index.json
```

Or merge it with another manifest:

```bash
node knowledge/build-index.mjs \
  --manifest knowledge/manifest-meta.jsonl,knowledge/manifest-pico.jsonl,knowledge/manifest-visionos.jsonl \
  --out knowledge/index.sqlite \
  --summary knowledge/index.json
```

Then point the server at the index:

```bash
PARITYXR_INDEX=./knowledge/visionos-index.sqlite node knowledge/mcp-server.mjs
```

`PARITYXR_INDEX` is the same switch on Windows PowerShell (`$env:PARITYXR_INDEX`).

## Query

```text
docs_search(query="visionOS ornaments", namespace="visionos")
docs_search(query="immersive space", namespace="visionos", engine="visionos")
docs_fetch(key="visionos:apple-hig/ornaments")
```

The imported index typically contains:

| Collection | Documents |
|---|---:|
| Apple HIG | 56 |
| SwiftUI | 66 |
| visionOS articles | 61 |
| stepinto.vision tutorials | 209 |
| Derived summaries | 2 |
| **Total** | **394** |

The exact count depends on the supplied snapshot. The reference README identifies
its crawl date (2026-11-23 in the reviewed copy); record the snapshot date in
your own notes.

## Licensing and freshness

- Apple HIG/SwiftUI/visionOS text: © Apple Inc.; original URLs are preserved in
  each document. Follow Apple's terms.
- stepinto.vision articles: © their authors; preserve the original URL.
- `summaries/` are derived notes and should be checked against the cited source.
- This is a local snapshot, not an Apple distribution. Verify exact API behavior
  against the `SOURCE:` URL and the current SDK.
- Do not add the imported full text to the npm package or a public repository.

## Toolchain routing

visionOS development requires a Mac with Apple silicon and Xcode. `vr_toolchain`
reports Xcode as:

- `ready` when `xcodebuild` is available on macOS;
- `partial` when `xcrun` exists but `xcodebuild` is not ready;
- `unsupported-host` on Windows/Linux;
- `not-probed` when `probe:false`.

Use `vr_setup(tool="xcode")` for the build/simulator/profile workflow and
`vr_guide(goal="...", platform="visionos", engine="visionos-native")` for the
visionOS app, immersive, or performance path. ParityXR does not install Xcode or
execute builds for the user.
