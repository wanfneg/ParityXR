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
- A ParityXR SQLite index. The repository does not ship one.

Build the synthetic fixture for a quick test (source checkout only):

```bash
npm run build:fixture
```

For a real corpus, build an index from your own manifest and corpus:

```bash
node knowledge/build-index.mjs --manifest <manifest.jsonl> --out <index.sqlite>
```

The index path can be provided with `--index` or `PARITYXR_INDEX`. The default is
`knowledge/index.sqlite` next to the server entry point.

## Tool names

The server exposes six tools without a prefix:

```text
docs_search
meta_docs_search
pico_docs_search
openxr_docs_search
docs_fetch
docs_stats
```

Clients may add their own prefix. For example, a client that uses the
`serverInfo.name` (`parityxr`) may show `mcp__parityxr__docs_search`. Through the
optional `fold` gateway the tools are `vr__docs_search`, `vr__meta_docs_search`,
`vr__pico_docs_search`, `vr__openxr_docs_search`, `vr__docs_fetch`, and
`vr__docs_stats`.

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
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/ParityXR/test/fixtures/index.sqlite"
      }
    }
  }
}
```

Restart the client completely after saving the file.

## Cursor

Project-level `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "parityxr": {
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/ParityXR/test/fixtures/index.sqlite"
      }
    }
  }
}
```

## VS Code

Project-level `.vscode/mcp.json` uses a `servers` object:

```json
{
  "servers": {
    "parityxr": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"],
      "env": {
        "PARITYXR_INDEX": "/absolute/path/to/ParityXR/test/fixtures/index.sqlite"
      }
    }
  }
}
```

## Generic stdio client

```text
command: node
args:    ["/absolute/path/to/ParityXR/knowledge/mcp-server.mjs"]
env:     PARITYXR_INDEX=/absolute/path/to/ParityXR/test/fixtures/index.sqlite
```

The server reads newline-delimited JSON-RPC from stdin and writes responses to
stdout. It writes diagnostics to stderr.

## Direct Streamable HTTP

Start the server without a token on loopback (fine for local testing):

```bash
node knowledge/http-server.mjs --index test/fixtures/index.sqlite --port 8093
```

With a bearer token:

PowerShell:

```powershell
$env:PARITYXR_INDEX = "test/fixtures/index.sqlite"
$env:PARITYXR_AUTH_TOKEN = "replace-with-a-secret"
node knowledge/http-server.mjs --port 8093
```

bash/zsh:

```bash
PARITYXR_INDEX=test/fixtures/index.sqlite \
PARITYXR_AUTH_TOKEN=replace-with-a-secret \
node knowledge/http-server.mjs --port 8093
```

Client configuration:

```json
{
  "mcpServers": {
    "parityxr": {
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
still exposes the six `vr__*` knowledge tools when those upstreams are down.

## npm package

The npm package is prepared for publication but is not on npm yet. After the
first release, the stdio entry can be configured as:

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

The package does not bundle an index. Set `PARITYXR_INDEX` (or pass `--index`)
to an index you built or obtained separately.

## Security notes

- Keep the HTTP server bound to `127.0.0.1` unless you put an authenticated proxy
  in front of it.
- Do not use the example token `change-me`.
- `PARITYXR_CORS_ORIGIN` is not an authentication boundary.
- See [SECURITY.md](../SECURITY.md) for the full deployment model.
