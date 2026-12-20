# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 0.1.x | Yes |
| < 0.1 | No |

ParityXR is pre-1.0. Security fixes are applied to the latest release on `main`.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Use GitHub's private vulnerability reporting for this repository if it is
enabled. If it is not available, contact the maintainer
[@wanfneg](https://github.com/wanfneg) through GitHub and request a private
channel. Include:

- the affected version or commit;
- the affected component (stdio server, HTTP server, gateway config, packaging);
- reproduction steps;
- the impact you believe is possible;
- any suggested mitigation.

You will receive an acknowledgement as soon as practical. Please allow time for a
fix and coordinated disclosure before publishing details.

## Deployment model and security boundaries

ParityXR is designed as a local-first service.

- The HTTP server binds to `127.0.0.1:8093` by default.
- `PARITYXR_AUTH_TOKEN` is optional. When set, it protects only the direct
  `POST /mcp` endpoint. It does **not** protect `GET /health`, and it is not
  enforced by the optional `fold` gateway.
- `GET /health` is unauthenticated and returns the document count.
- `PARITYXR_CORS_ORIGIN` adds a CORS response header; it is not an
  authentication or authorization boundary.
- The optional `fold` gateway listens on `127.0.0.1:8080` by default. Its
  authentication is controlled by the gateway configuration, not by
  `PARITYXR_AUTH_TOKEN`.
- Do not expose the HTTP or gateway ports directly to the public internet. Put a
  reverse proxy, network policy, or gateway authentication in front of them.
- Never use the example token `change-me` in a deployed service.
- Sessions are held in memory and are not persisted. Restarting the server
  invalidates them.

## Scope

In scope:

- the MCP stdio and HTTP servers in `knowledge/`;
- index construction and query handling;
- packaging, startup scripts, and container configuration;
- documentation that could cause an insecure deployment.

Out of scope:

- vulnerabilities in upstream documentation sites or third-party repositories;
- the security of a user-supplied corpus or index;
- misconfiguration that exposes a local service to an untrusted network.
