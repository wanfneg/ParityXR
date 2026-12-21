# MCP client setup

ParityXR is a standard MCP server. It does not depend on a particular client.

There are three connection paths:

| Path | Endpoint | Notes |
|---|---|---|
| Direct stdio | `knowledge/mcp-server.mjs` | Recommended. No port, no gateway. |
| Direct Streamable HTTP | `http://127.0.0.1:8093/mcp` | POST-only; optional bearer token. |
| Optional fold gateway | `http://127.0.0.1:8080/mcp` | Requires the external `fold` binary; exposes `vr__*` tools. |

## Prerequisites

- Node.js 22.13 or newer.
- No index is required for the bundled OpenXR starter. The source checkout and
  the npm package include `data/openxr-starter.sqlite` (one document, the
  official OpenXR API Reference Pages, CC-BY-4.0).
- For Meta, PICO, Android, or the full corpus, provide a full index with
  `--index` or `PARITYXR_INDEX`.

Quick check with the bundled starter:

```bash
node knowledge/search.mjs --index data/openxr-starter.sqlite "xrCreateInstance" --limit 3
```

To test the synthetic fixture instead (source checkout only):

```bash
npm run build:fixture
node knowledge/search.mjs --index test/fixtures/index.sqlite "sample fixture"
```

For a real full corpus, build an index from your own manifest and corpus:

```bash
node knowledge/build-index.mjs --manifest <manifest.jsonl> --out <index.sqlite>
```

The index path can be provided with `--index` or `PARITYXR_INDEX`. Without
either, the server uses `knowledge/index.sqlite` if present; otherwise it uses
the bundled `data/openxr-starter.sqlite`.

## Tool names

The server exposes 20 tools without a prefix:

```text
docs_search
meta_docs_search
pico_docs_search
openxr_docs_search
docs_fetch
docs_stats
vr_plan
vr_capabilities
vr_compare
vr_checklist
vr_troubleshoot
vr_compatibility
vr_migration
vr_toolchain
vr_guide
vr_setup
vr_verify
vr_learn
vr_project_audit
vr_doctor
```

Clients may add their own prefix. For example, a client that uses the
`serverInfo.name` (`parityxr`) may show `mcp__parityxr__docs_search`. Through the
optional `fold` gateway each tool gets the `vr__` namespace prefix, so the
documentation tools become `vr__docs_search` through `vr__docs_stats`, and the
VR development tools become `vr__vr_plan` through `vr__vr_doctor`.

## Official VR MCP servers

ParityXR does not proxy the vendor tools by default. Add the official servers to
the same client when you need device, Editor, or runtime capabilities:

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "npx",
      "args": ["-y", "parityxr"]
    },
    "metavr": {
      "command": "npx",
      "args": ["-y", "metavr@latest", "mcp", "server"]
    }
  }
}
```

- `metavr`: run `npx -y metavr@latest init` or use the stdio entry above.
- PICO: run `pico-cli setup` first, then use `pico-cli knowledge server` or the
  registered `pico-dev-knowledge` server.
- Unity: install `com.unity.ai.assistant`, enable Unity MCP in Project Settings,
  and approve the connection.
- Unreal: enable Unreal MCP/All Toolsets and connect to
  `http://127.0.0.1:8000/mcp`.
- WebXR/IWSDK: use `npx @iwsdk/cli mcp inspect` and the IWSDK runtime server after `iwsdk dev up`.
- visionOS: use Xcode, the visionOS Simulator, and Instruments. ParityXR does not
  assume an Apple MCP server; import a local `visionOS-Reference` corpus with
  `scripts/import-visionos.mjs` and search namespace `visionos`.

The optional `fold` gateway cannot launch stdio servers by itself; it needs
`fold-stdio`. Without that sidecar, configure the official servers directly.

If the client supports MCP prompts, `vr-start`, `vr-implement`, `vr-debug`,
`vr-ship`, and `vr-verify` provide workflow entry points; see
[prompts.md](reference/prompts.md).

## Claude Desktop

Configuration file:

- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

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

Restart the client completely after saving the file. The local JSON file is
stdio-only; remote MCP connectors must be reachable on public HTTPS, so a
loopback HTTP server cannot be added as a Claude connector.

## Cursor

Project-level `.cursor/mcp.json` (or `~/.cursor/mcp.json` for all projects):

```json
{
  "mcpServers": {
    "parityxr": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
    }
  }
}
```

## VS Code

The current workspace format is `.mcp.json` with a `mcpServers` object:

```json
{
  "mcpServers": {
    "parityxr": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
    }
  }
}
```

`~/.copilot/mcp-config.json` is the user-scoped equivalent. The older
`.vscode/mcp.json` + `servers` shape is a deprecated Local-harness format; keep
it only if your editor version still requires it.

## Claude Code

Project `.mcp.json` (requires interactive approval), or `~/.claude.json` for
user scope:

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

An HTTP entry must include `"type": "http"`; an entry with `url` but no `type`
is skipped. Use `claude mcp list` or `/mcp` to verify.

## Codex CLI

`~/.codex/config.toml`, or a trusted project's `.codex/config.toml`:

```toml
[mcp_servers.parityxr]
command = "node"
args = ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
```

For HTTP, use `url`; use `bearer_token_env_var` or `http_headers` for auth,
not a generic `headers` key. Verify with `codex mcp list` or `/mcp`.

## DSH

Add a client entry to `~/.dsh/profiles/<profile>/cordis.patch.yml`:

```yaml
- insert:
    - id: mcp-parityxr
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: parityxr
        transport: stdio
        command: node
        args: ['/absolute/path/to/ParityXR/knowledge/mcp-server.mjs']
```

Restart DSH and verify with `dsh web --dump-config`.

## Android Studio

Android Studio's MCP client is HTTP-only and does not support stdio. Start the
ParityXR HTTP server, then add `mcp.json` in the Android Studio configuration
directory:

```json
{
  "mcpServers": {
    "parityxr": {
      "httpUrl": "http://127.0.0.1:8093/mcp"
    }
  }
}
```

Use `url` only for a legacy SSE endpoint. Add it via Settings > Tools > AI > MCP
Servers > Add via JSON; `/mcp` in chat lists the tools.

## Generic stdio client

```text
command: node
args:    ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
```

Without `PARITYXR_INDEX`, the bundled OpenXR starter index is used. Add
`PARITYXR_INDEX=/absolute/path/to/index.sqlite` for a full local corpus.

The server reads newline-delimited JSON-RPC from stdin and writes responses to
stdout. It writes diagnostics to stderr.

## Direct Streamable HTTP

Start the server without a token on loopback (fine for local testing):

```bash
node knowledge/http-server.mjs --port 8093
```

Without `PARITYXR_INDEX`, the bundled OpenXR starter index is used.

With a bearer token:

PowerShell:

```powershell
$env:PARITYXR_AUTH_TOKEN = "replace-with-a-secret"
node knowledge/http-server.mjs --port 8093
```

bash/zsh:

```bash
PARITYXR_AUTH_TOKEN=replace-with-a-secret \
node knowledge/http-server.mjs --port 8093
```

Client configuration:

```json
{
  "mcpServers": {
    "parityxr": {
      "type": "http",
      "url": "http://127.0.0.1:8093/mcp",
      "headers": {
        "Authorization": "Bearer replace-with-a-secret"
      }
    }
  }
}
```

Health check:

```bash
curl http://127.0.0.1:8093/health
```

`GET /health` is unauthenticated and reports the document count.
`PARITYXR_AUTH_TOKEN` protects only `POST /mcp`; it does not protect `/health`
and is not enforced by `fold`.

The HTTP transport accepts JSON-RPC over `POST /mcp`. Server-Sent Events on
`GET /mcp` are not enabled (the server returns `405`).

## Optional fold gateway

The `fold` gateway is an external Go binary and is not included in this
repository. Start the knowledge HTTP server first, then point `fold` at it.

A knowledge-only configuration is provided in `fold.knowledge.json`:

```json
{
  "upstreams": [
    {
      "id": "knowledge",
      "url": "http://127.0.0.1:8093/mcp",
      "namespace": "vr"
    }
  ]
}
```

Start it with your `fold` binary:

```bash
fold --config fold.knowledge.json --port 8080
```

Client configuration:

```json
{
  "mcpServers": {
    "parityxr-gateway": {
      "url": "http://127.0.0.1:8080/mcp"
    }
  }
}
```

The gateway's authentication is controlled by its own configuration.
`PARITYXR_AUTH_TOKEN` is not forwarded or enforced by `fold`.

The repository's `fold.config.json` also includes optional Meta and PICO
upstreams on ports 8091 and 8092. Those shims require `fold-stdio`, `metavr`, and
`pico-cli`; they are optional and currently unavailable on Windows. The gateway
still exposes the 19 `vr__*` knowledge tools when those upstreams are down.

## npm package

The package includes the OpenXR starter index, so the stdio entry works
immediately for OpenXR. Set `PARITYXR_INDEX` only when you want a full local
corpus.

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "npx",
      "args": ["-y", "parityxr"]
    }
  }
}
```

For a full index:

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "npx",
      "args": ["-y", "parityxr"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/index.sqlite"
      }
    }
  }
}
```

## Security notes

- Keep the HTTP server bound to `127.0.0.1` unless you put an authenticated proxy
  in front of it.
- Do not use the example token `change-me`.
- `PARITYXR_CORS_ORIGIN` is not an authentication boundary.
- See [SECURITY.md](../SECURITY.md) for the full deployment model.
