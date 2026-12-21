# Attribution and data licensing

ParityXR is a local-first VR development knowledge gateway and MCP server. The
repository contains **project code, decision guidance, and metadata**, not a
redistribution of upstream documentation.

This document describes the upstream sources, the licenses recorded in the
repository, and the boundary between what is committed to git/npm and what is
built locally. It is not legal advice.

## What is distributed

| Surface | Contents |
|---|---|
| Git repository | Source code, configuration, documentation, project-authored VR playbook, official tooling catalog/guides/workflows, metadata-only link catalog, and the single-document OpenXR starter index. |
| npm package | The same project code plus documentation, the VR playbook, the official tooling catalog/guides/workflows, the link catalog, and the OpenXR starter index. |
| Docker image | Runtime code plus the OpenXR starter index, VR playbook, and official tooling catalog/guides/workflows; no Meta/PICO corpus or full index. |
| `data/vr-playbook.json` | Project-authored engine/platform profiles, checks, troubleshooting patterns, and official source links under Apache-2.0. No upstream document bodies. |
| `data/official-tooling.json` | Project-authored CLI/MCP catalog, setup commands, tutorial links, and verification policy under Apache-2.0. No upstream document bodies. |
| `data/official-guides.json` | Project-authored install/connect/verify/usage guides and security notes under Apache-2.0. No upstream document bodies. |
| `data/official-workflows.json` | Project-authored task-level implementation paths and acceptance checks under Apache-2.0. No upstream document bodies. |
| Local build | `knowledge/corpus/`, `knowledge/manifest*.jsonl`, and `knowledge/index.sqlite` are generated locally and are gitignored. |

`knowledge/catalog/links.jsonl` contains URLs, titles, hashes, and indexing
metadata. It does not contain upstream document bodies.

## Upstream sources

| Source | Local entries | License / terms as recorded in this repository | Distribution |
|---|---:|---|---|
| Khronos OpenXR generated man pages | 2,219 | CC-BY-4.0. The upstream notice is retained in the generated pages. | Local corpus only. |
| Khronos OpenXR starter index (`data/openxr-starter.sqlite`) | 1 | CC-BY-4.0. Contains the official OpenXR API Reference Pages. | Bundled in the repository, npm package, and Docker image. |
| Khronos OpenXR specification chapters and extension sources | 275 (+5 additional source pages) | Published by The Khronos Group in `KhronosGroup/OpenXR-Docs`; see the upstream repository for the exact terms. | Local corpus only. |
| Meta Horizon OS documentation | 2,209 | Upstream terms have not been re-licensed by ParityXR. Refer to Meta's documentation terms. | Local corpus only; not redistributed. |
| PICO developer documentation | 400 | Upstream terms have not been re-licensed by ParityXR. PICO proprietary SDKs remain link-only. | Local corpus only; not redistributed. |
| Android platform documentation | 4 | Upstream terms have not been re-licensed by ParityXR. Refer to Android's documentation terms. | Local corpus only. |
| GitHub repositories | 851 entries / 155 repositories | Per-repository SPDX identifiers are recorded in `knowledge/github-repos.json` and `knowledge/license-report.md`. 87 repositories are stored locally; 68 are link-only. | Mixed; see the per-repository record. |
| Godot documentation | 1 | CC BY 3.0, as stated by the upstream page. | Local corpus only. |
| WebSpatial documentation | 1 | MIT, as stated by the upstream page. | Local corpus only. |

Counts above are the 2026-12-20 snapshot. See `docs/reference/corpus.md` for the
current source and namespace tables.

## Khronos attribution

The OpenXR generated man pages are:

> © The Khronos Group Inc. Licensed under the Creative Commons Attribution 4.0
> International License (CC-BY-4.0).

ParityXR converts the upstream HTML into Markdown for local indexing and removes
navigation and page chrome. The upstream license notice is retained in the
generated corpus.

The bundled `data/openxr-starter.sqlite` is a searchable index of the official
[OpenXR API Reference Pages](https://registry.khronos.org/OpenXR/specs/1.1/man/html/openxr.html).
It is distributed under the same CC-BY-4.0 terms. Its provenance and SHA-256 are
recorded in `data/openxr-starter.json`.

## GitHub repository policy

The project uses a conservative store/link split:

- Repositories with a recognized permissive license are stored locally for
  indexing.
- Repositories with proprietary, missing, or unclassified terms are link-only.
  Their local entry contains a stub with the repository URL and license evidence,
  not upstream source text.

See `knowledge/GITHUB.md`, `knowledge/license-report.md`, and
`knowledge/github-repos.json`.

## No upstream text in contributions

Contributors must not commit upstream documentation bodies, scraped page text, or
proprietary SDK sources to this repository. The corpus and index are local build
artifacts. The VR playbook may cite official URLs, but must not copy upstream
text. Pull requests that add such content will be rejected.

## Reporting an attribution problem

If you believe this repository misattributes or improperly includes your
content, open an issue at <https://github.com/wanfneg/ParityXR/issues> or use the
security contact described in `SECURITY.md` for sensitive reports. Include the
source URL, the affected file, and the license or terms you rely on.
