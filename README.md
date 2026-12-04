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
| PICO developer docs | 397 |
| Khronos OpenXR chapters + man pages + notes | 2,500 |
| Android platform docs | 4 |
| GitHub official repos | 851 entries (155 repos; 87 content / 68 link-only) |
| Index total | 5,962 |

## Quick start

DSH desktop profile already points at the stdio server; open a new chat and expect:

```text
mcp__parityxr-knowledge__docs_search
mcp__parityxr-knowledge__docs_fetch
mcp__parityxr-knowledge__docs_stats
```

Other MCP clients can launch it directly:

```bash
node knowledge/mcp-server.mjs
```

Client configs: `docs/mcp-clients.md`.  
Conformance smoke test:

```bash
npm run test:mcp
```

Optional HTTP/fold path:

```bash
node scripts/start-knowledge.mjs
node scripts/verify-knowledge.mjs
```

## Standard MCP packaging

- stdio entry: `knowledge/mcp-server.mjs`
- package bin: `parityxr-mcp`
- registry metadata: `server.json`
- standard client configs: `docs/mcp-clients.md`
- smoke test: `scripts/test-mcp-stdio.mjs`
- official MCP SDK conformance: `npm run test:mcp:sdk` (stdio) and `npm run test:mcp:sdk:http` (Streamable HTTP)
- SDK pin: `@modelcontextprotocol/sdk@1.32.2`; it implements MCP 2025-11-25, while the server also supports 2026-07-28

The repository is still private and the npm package is not published; the configs are ready for later release.

## Self-hosted HTTP MCP

Windows native path (recommended):

```powershell
$env:PARITYXR_AUTH_TOKEN = "change-me"
npm run start:mcp:http
```

Endpoint: `http://127.0.0.1:8093/mcp`. This is a plain Node process; no Docker/WSL required.

Docker files are kept only as an optional Linux/CI packaging path. They are not part of Windows acceptance and are not required to run the service.

## Notes

- Meta/PICO shims are optional. Gateway health is degraded when they are down; the direct stdio knowledge server does not depend on them.
- fold-stdio currently has no working Windows build, so the full Meta/PICO shim path is unavailable; the knowledge upstream does not depend on it.
- Corpus, coverage, license and evaluation records live in knowledge/.
- Integrity audit: node knowledge/audit-integrity.mjs (expect 3,633 verified, 0 errors, 0 orphans).
