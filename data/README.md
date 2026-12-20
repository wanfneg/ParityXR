# OpenXR starter index

`openxr-starter.sqlite` is the only documentation payload distributed with the
npm package. It contains one document:

| Field | Value |
|---|---|
| Document | OpenXR API Reference Pages |
| ID | `openxr:man/html/openxr.html` |
| Source | <https://registry.khronos.org/OpenXR/specs/1.1/man/html/openxr.html> |
| License | CC-BY-4.0 |
| Tokenizer | `unicode61` |
| Documents | 1 |
| Size | about 9.5 MB |

The full local corpus (Meta, PICO, OpenXR chapters, GitHub entries, Android) is
not distributed. It is built locally and selected with `PARITYXR_INDEX`.

## Attribution

The OpenXR API Reference Pages are:

> © The Khronos Group Inc. Licensed under the Creative Commons Attribution 4.0
> International License (CC-BY-4.0).

See [../ATTRIBUTION.md](../ATTRIBUTION.md) for the complete data boundary.

## Rebuild

The starter index is generated from the local OpenXR man-page corpus:

```bash
npm run build:starter
```

That command requires `knowledge/manifest-openxr-man.jsonl` and the corresponding
`knowledge/corpus/openxr/man/html/openxr.md` file, which are not distributed.
`data/openxr-starter.json` records the source URL, license, byte size, and SHA-256
of the generated index.

## Default behavior

When no `--index` or `PARITYXR_INDEX` is provided, the servers use
`knowledge/index.sqlite` if it exists; otherwise they use
`data/openxr-starter.sqlite`. This makes a fresh source checkout and a fresh npm
install usable for OpenXR search immediately.
