# Bundled data

The package bundles a one-document OpenXR starter index with provenance metadata,
the project-authored VR development playbook, the official tooling catalog, and
the detailed official-tool setup guides.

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

## VR development playbook

`vr-playbook.json` is the curated data behind the seven VR decision tools. It
contains engine and platform profiles, capability considerations, stage
checklists, troubleshooting patterns, compatibility notes, migration routes, and
official source links. It contains project-authored guidance, not copied upstream
documentation bodies, and is licensed with the project under Apache-2.0.

`official-tooling.json` is the catalog behind `vr_toolchain`, `vr_guide`,
`vr_setup`, `vr_verify`, `vr_learn`, and `vr_project_audit`. It records official
CLI/MCP commands, tool names, tutorials, setup steps, and the fold/stdio
limitation. `official-guides.json` contains the detailed
install/connect/verify/usage guide returned by `vr_setup`;
`official-workflows.json` contains the task-level implementation paths returned
by `vr_guide`. They contain project-authored metadata and instructions, not
upstream documentation bodies.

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
