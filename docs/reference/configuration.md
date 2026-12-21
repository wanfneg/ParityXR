# Configuration reference

ParityXR reads configuration from command-line flags and environment variables.
The direct stdio server only needs an index; the HTTP server and the optional
gateway add network settings.

## Knowledge servers

Both `knowledge/mcp-server.mjs` (stdio) and `knowledge/http-server.mjs` (HTTP)
resolve the index in this order:

1. `--index=<path>`
2. `--index <path>`
3. `PARITYXR_INDEX`
4. `<server directory>/index.sqlite` if it exists
5. `<server directory>/../data/openxr-starter.sqlite` if it exists

Relative paths are resolved from the current working directory.

| Variable | Default | Used by | Notes |
|---|---|---|---|
| `PARITYXR_INDEX` | full index if present, otherwise the bundled OpenXR starter | stdio + HTTP | Optional. Set it to a full local index for Meta/PICO/Android coverage. |
| `PARITYXR_HOST` | `127.0.0.1` | HTTP | Bind address. |
| `KNOWLEDGE_HOST` | `127.0.0.1` | HTTP | Fallback for `PARITYXR_HOST`. |
| `PARITYXR_PORT` | `8093` | HTTP | Takes precedence over `KNOWLEDGE_PORT`. |
| `KNOWLEDGE_PORT` | `8093` | HTTP | Fallback port, used by `scripts/start-knowledge.mjs`. |
| `PARITYXR_AUTH_TOKEN` | empty (disabled) | HTTP | Bearer token for `POST /mcp` only. `/health` and CORS preflight bypass it. |
| `PARITYXR_CORS_ORIGIN` | empty | HTTP | Adds `access-control-allow-origin` and `Vary: Origin`. Not an auth boundary. |
| `PARITYXR_MAX_BODY_BYTES` | `8388608` (8 MiB) | HTTP | Larger request bodies receive `413 Request too large`. |

The HTTP server accepts MCP JSON-RPC over `POST /mcp`. It does not enable an SSE
stream on `GET /mcp`; that request returns `405`.

`PARITYXR_AUTH_TOKEN` is not read by the optional `fold` gateway. Gateway
authentication depends on the gateway configuration.

## Startup scripts

`scripts/start.mjs` and `scripts/verify.mjs` read these variables. Command-line
flags take precedence where supported.

| Variable | Default | Purpose |
|---|---|---|
| `PARITYXR_CONFIG` | `fold.config.json` | Gateway configuration file. |
| `PARITYXR_GATEWAY_PORT` | `8080` | fold gateway port. |
| `PARITYXR_GATEWAY_HOST` | `127.0.0.1` | fold gateway host. |
| `PARITYXR_META_PORT` | `8091` | Meta shim port. |
| `PARITYXR_PICO_PORT` | `8092` | PICO shim port. |
| `PARITYXR_META_CMD` | `npx -y metavr mcp server` | Command used to start the Meta upstream shim. |
| `PARITYXR_PICO_CMD` | `pico-cli knowledge server` | Command used to start the PICO upstream shim. |
| `PARITYXR_FOLD_BIN` | `bin/fold.exe` (Windows) or `bin/fold` | fold gateway binary. |
| `PARITYXR_FOLD_STDIO_BIN` | `bin/fold-stdio.exe` (Windows) or `bin/fold-stdio` | stdio-to-HTTP shim binary. |
| `PARITYXR_EXPECT_PICO_VERSION` | `6.2` | Expected PICO version in `scripts/verify.mjs`; use `any` to disable. |

`scripts/start-knowledge.mjs` takes flags instead of environment variables:

| Flag | Default | Purpose |
|---|---|---|
| `--gateway-port` | `8080` | fold port. |
| `--knowledge-port` | `8093` | knowledge HTTP port. |
| `--config` | `fold.config.json` | Gateway configuration. |
| `--fold-bin` | platform default under `bin/` | fold binary or a command on `PATH`. |

`scripts/start-knowledge.mjs` starts the knowledge server and the gateway. It
does not start Meta/PICO shims. The gateway still exposes the 19 `vr__*`
knowledge tools when those upstreams are absent, including the VR development
tools such as `vr__vr_plan`, `vr__vr_toolchain`, `vr__vr_guide`,
`vr__vr_setup`, and `vr__vr_verify`.

## Gateway configuration

`fold.config.json` defines three upstreams:

| Upstream ID | URL | Namespace |
|---|---|---|
| `knowledge` | `http://127.0.0.1:8093/mcp` | `vr` |
| `meta-docs` | `http://127.0.0.1:8091/mcp` | `meta` |
| `pico-docs` | `http://127.0.0.1:8092/mcp` | `pico` |

`fold.knowledge.json` defines only the knowledge upstream. It is useful when you
want the gateway to start without Meta/PICO shims.

The gateway is an external Go binary. It is not bundled with this repository and
is not installed by `npm ci`. `fold-stdio` is also external; the current Windows
setup does not provide it.

## Docker

`docker-compose.yml` passes these variables to the HTTP server:

| Variable | Compose default | Notes |
|---|---|---|
| `PARITYXR_INDEX` | empty (bundled OpenXR starter) | Set to `/data/index.sqlite` and mount `./knowledge` at `/data` to use a full corpus. |
| `PARITYXR_HOST` | `0.0.0.0` | Container bind address. The host port is published on `127.0.0.1`. |
| `PARITYXR_PORT` | `8093` | Container port. |
| `PARITYXR_AUTH_TOKEN` | `${PARITYXR_AUTH_TOKEN:-}` | Empty by default; set it before exposing the service. |
| `PARITYXR_CORS_ORIGIN` | `${PARITYXR_CORS_ORIGIN:-}` | Optional. |

The image contains the OpenXR starter index, so it can serve OpenXR search without
a mounted corpus. A full local index must be mounted and selected explicitly.

## Precedence and Windows notes

- `--index` overrides `PARITYXR_INDEX`.
- `PARITYXR_PORT` overrides `KNOWLEDGE_PORT`.
- `--port` overrides both for `knowledge/http-server.mjs`.
- On Windows, a command named `fold` on `PATH` may be the coreutils text filter,
  not the gateway. Pass an explicit `--fold-bin` or set `PARITYXR_FOLD_BIN`.
- The Meta/PICO shim path requires `fold-stdio`, `metavr`, and `pico-cli`. These
  are optional dependencies, not npm dependencies of this project.

## Security-related settings

- Keep `PARITYXR_HOST` at `127.0.0.1` unless an authenticated proxy is in front.
- Set `PARITYXR_AUTH_TOKEN` before exposing the HTTP server to anything other than
  loopback.
- Do not rely on `PARITYXR_CORS_ORIGIN` for authorization.
- See [SECURITY.md](../../SECURITY.md) for the deployment model.
