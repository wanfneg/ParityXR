# ParityXR

Thin MCP gateway + local VR documentation knowledge base for DSH.

## What it is

- fold gateway federates upstream MCP servers; DSH connects to one endpoint (/mcp).
- local knowledge service indexes Meta, PICO, OpenXR and official GitHub docs into SQLite FTS5.
- through fold, knowledge tools are exposed as vr__docs_search, vr__meta_docs_search, vr__pico_docs_search, vr__openxr_docs_search, vr__docs_fetch, vr__docs_stats.

## Current corpus

| Source | Docs |
|---|---:|
| Meta Horizon OS | 2,209 |
| PICO developer docs | 289 |
| Khronos OpenXR | 275 / 276 |
| GitHub official repos | 851 entries (155 repos; 87 content / 68 link-only) |
| Index total | 3,626 |

## Quick start

    node scripts/start-knowledge.mjs
    node scripts/verify-knowledge.mjs

Then merge dsh/cordis.patch.yml into your DSH profile and restart DSH.
Expect mcp__parityxr-gateway__vr__* tools.

## Notes

- Meta/PICO shims are optional. Gateway health is degraded when they are down; vr__* tools still work.
- fold-stdio currently has no working Windows build, so the full Meta/PICO shim path is unavailable; the knowledge upstream does not depend on it.
- Corpus, coverage, license and evaluation records live in knowledge/.
- Integrity audit: node knowledge/audit-integrity.mjs (expect 3,626 verified, 0 errors, 0 orphans).
