# Official toolchain routing

ParityXR is an **official-first routing layer**. It keeps the local knowledge
corpus, but it does not proxy, embed, or execute Meta's, PICO's, Unity's,
Epic's, or Khronos's own tools. Detailed per-tool setup and first-use steps are
in [the official tools guide](../guides/official-tools.md). The routing layer
answers three questions:

1. Which official tool is authoritative for this task?
2. Is it installed, configured, and reachable?
3. What evidence is still missing before a claim can be stated as fact?

## Tool matrix

| Tool | Official source | Transport | Use it for |
|---|---|---|---|
| `metavr` | <https://developers.meta.com/vr/essentials/metavr-install/> | stdio MCP | Meta/Horizon docs, Quest devices, logcat, screenshots, UI automation, Perfetto, Store validation, Meta skills |
| `pico-cli` / `pico-dev-knowledge` | <https://developer.picoxr.com/document/pico-cli/> | stdio MCP | PICO knowledge graph, emulator, device, app, logs, captures, performance |
| Unity MCP | <https://docs.unity3d.com/Packages/com.unity.ai.assistant@2.6/manual/integration/unity-mcp-get-started.html> | Editor bridge/relay | Unity scenes, assets, scripts, Console, Editor automation |
| Meta XR Unity MCP Extension | <https://developers.meta.com/vr/documentation/unity/unity-mcp-extension/> | Unity MCP extension | Meta XR GameObjects, interactions, teleport hotspots |
| Unreal MCP | <https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor> | Streamable HTTP `127.0.0.1:8000/mcp` | Unreal Editor toolsets, actors, Blueprints, materials, PCG, Niagara, Sequencer |
| IWSDK runtime MCP | <https://developers.meta.com/vr/documentation/iwsdk/ai/mcp-tools/> | stdio MCP | WebXR sessions, emulated hands/controllers, browser evidence, scene/ECS/UIKitML |
| Android tooling | <https://developer.android.com/develop/xr> | CLI | Android XR docs, manifests, target SDK, 16 KB pages, ADB |
| Xcode / visionOS | <https://developer.apple.com/documentation/visionos> | CLI | visionOS builds, SwiftUI/RealityKit, Simulator/device, Instruments |
| OpenXR specification | <https://registry.khronos.org/OpenXR/> | local docs | Standard API behavior, extensions, loader, spec wording |

`fold` is not a vendor tool. It is an optional MCP gateway. Its config only
accepts HTTP upstreams; stdio servers such as `metavr` and `pico-cli` require the
`fold-stdio` sidecar. On Windows, a `fold.exe` without `fold-stdio` cannot
launch those servers through fold. Use the official MCP server directly in the
client until a bridge is installed.

## PICO CLI: direct integration

PICO CLI is a real MCP server, not only a documentation downloader. The official
setup installs user-level knowledge and registers:

- `pico-dev-knowledge` — tools `graph_stats`, `switch_workspace`, `query_graph`
- `pico-spatial-editor`
- `unity-mcp`

The knowledge server command is:

```bash
pico-cli knowledge server
```

Before starting it, the knowledge graph must exist. Check:

```bash
pico-cli knowledge list
pico-cli knowledge doctor
```

The official setup path is:

```bash
pico-cli setup --region <cn|row|us> --agent-tool <host> --yes
```

This changes user-level state. Read the official installation guide and confirm
the region, agent host, and project before running it. ParityXR's
`vr_toolchain` reports the current state and returns the command; it does not run
setup automatically. If your client is not one of PICO's supported agent hosts,
use `pico-cli knowledge server` directly as a stdio server after setup.

For a project:

```bash
pico-cli project configure --platform <spatial|unity> --project <absolute-path> --yes
```

PICO's official `knowledge-query` skill handles cross-platform or cross-version
queries by switching workspace and restoring the baseline. Do not copy that
logic into ParityXR; call the official `query_graph` tool and respect the
official fallback rules.

## Meta VR CLI: direct integration

`metavr` is both a CLI and an MCP server. The current release advertises roughly
40+ tools (a recent probe returned 47); the live `tools/list` is authoritative.
Key tools include `vr_docs_search`, `vr_docs_get_page`, `vr_api_search`,
`vr_api_details`, `device_logcat`, `device_screenshot`, `metavr_app`,
`metavr_device`, `perf_trace_*`, `ui_*`, `store_submission_*`, and
`vr_skill_search` / `vr_skill_load`.

Install or run it:

```bash
npx -y metavr@latest init
npx -y metavr@latest mcp server
```

The bundled Meta agent skills include `hz-quest-verify-first`, which explicitly
checks Quest answers against authoritative Meta sources instead of training data.
ParityXR should route Meta API and capability questions to `metavr` first and use
the local Meta corpus only as offline fallback.

## Unity and Unreal

Unity MCP runs a bridge in the Editor and a relay process started by the client.
The project must be open, the MCP bridge enabled, and the external connection
approved. The Meta XR extension adds Meta-specific scene and interaction tools on
top of Unity MCP.

Unreal MCP is **experimental** in Unreal Engine 5.9. It runs inside the Editor,
serves Streamable HTTP at `http://127.0.0.1:8000/mcp`, and uses four tool-search
meta-tools by default (`list_toolsets`, `describe_toolsets`, `describe_tools`,
`call_tool`). Do not claim that an Unreal tool is available before listing the
toolsets.

## Tool responses

`vr_toolchain` is read-only:

```json
{
  "task": "PICO knowledge query",
  "platform": "pico",
  "probe": true
}
```

It returns installed tools, versions, PICO knowledge state, Xcode/visionOS host
status, project markers, official routes, setup recommendations, and the
verification policy. A missing
tool is reported as `missing` or `setup-required`, not silently treated as
available.

Tool status values:

| Status | Meaning |
|---|---|
| `ready` | The CLI/server is installed and its basic checks passed. |
| `project-ready` | A project marker/package is present; the Editor or server may still need to start. |
| `available-via-npx` | Not installed globally, but a supported `npx` launch path exists. |
| `partial` | Part of the toolchain is present (for example `xcrun` without a usable `xcodebuild`). |
| `unsupported-host` | The tool cannot run on this OS (for example Xcode/visionOS on Windows/Linux). |
| `setup-required` | Installed, but required knowledge/auth/configuration is missing. |
| `requires-package` / `requires-plugin` / `requires-config` | A project exists, but the official integration is not configured. |
| `degraded` | Partially configured; inspect recommendations. |
| `missing` | Not found on this machine. |
| `not-detected` | No matching project/engine was found. |
| `not-probed` | `probe:false`; no CLI/background check was run. |
| `unrelated-binary` | A binary with the same name was found but is not the intended tool. |

The overall `status` is one of `ready`, `degraded`, `project-ready`,
`available-via-npx`, `missing`, or `not-probed`. It is a routing hint, not a
claim that every optional vendor tool is installed. `vr_project_audit` uses
`gaps-found`, `no-known-gaps`, or `not-a-project`.

`vr_setup` returns the detailed prerequisites, install/connect commands,
verification checks, first-use examples, troubleshooting, warnings, and sources
for one official tool. It never installs or executes anything. The same content
is available as a readable guide in
[official-tools.md](../guides/official-tools.md).

`vr_guide` goes one level up: it maps a concrete goal (for example, "add hand
tracking to a PICO Unity project") to an ordered workflow with official tools,
acceptance checks, documentation, and readiness context. It also never executes
the workflow.

`vr_setup` also accepts a `client` argument and returns a `clientConfig` block
with the target file, format, and server entry for Claude Desktop, Cursor,
VS Code, Claude Code, Codex, DSH, Android Studio, or a generic client. See
[the official tools guide](../guides/official-tools.md#client-configuration).

`vr_verify` is the anti-hallucination gate:

```json
{
  "claim": "PICO hand tracking is supported",
  "platform": "pico"
}
```

It returns `official-required` with `mustCall` entries such as
`pico-dev-knowledge.query_graph`, plus local evidence. A claim is not treated as
fact until the official tool is called or the official page is fetched and cited.

`vr_project_audit` reads project markers only:

- Unity: `ProjectSettings/ProjectVersion.txt`, `Packages/manifest.json`
- Unreal: `*.uproject`, `Config/DefaultEngine.ini`
- PICO: `.pico-env.json`, Gradle PICO SDK entries
- Android: Gradle files, `AndroidManifest.xml`
- WebXR: `iwsdk.config.json`, `package.json`, `public/scenes`
- MCP: `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`

It never writes to the project, installs packages, or runs a device command.

## Verification policy

Source priority:

1. Official MCP tool result
2. Official documentation page
3. Local ParityXR corpus
4. Model memory

Rules:

- Do not state an API, permission, capability, version, or Store requirement as
  fact from memory.
- Call the official tool or fetch the official page before answering when one is
  listed.
- Cite namespace, title, URL, and version.
- Separate OpenXR standard behavior from Meta-specific and PICO-specific
  behavior.
- If the official tool is unavailable, say so and give the setup/reconnect
  action. Do not invent a result.
- Treat Unreal MCP as experimental and version-sensitive.

## Security

- `vr_toolchain` and `vr_project_audit` are read-only.
- The official tools include device and Editor write operations. ParityXR does
  not proxy or re-expose them by default.
- Do not run `pico-cli setup`, `metavr init`, device commands, or Editor commands
  without user approval.
- PICO's setup guide explicitly warns against duplicate MCP registrations.
- Do not expose any of these local MCP servers beyond loopback without an
  authenticated proxy.
