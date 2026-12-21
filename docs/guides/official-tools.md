# Official tool setup and usage guide

ParityXR is a **routing layer**, not an executor. This guide gives the setup,
verification, and first-use path for the official tools that ParityXR points to.
ParityXR can return the same guide through `vr_setup`; it never runs the
commands for you.

Use `vr_toolchain` first. If a tool is missing or `setup-required`, call
`vr_setup` with the tool id and give the user the exact commands. Installations,
sign-ins, device operations, and Editor changes need explicit approval.

For a concrete feature request, call `vr_guide` first. It returns the official
implementation path: stages, official tool calls, documentation, and acceptance
checks. This guide covers the tool-level setup that `vr_guide` points to.

## Task-level implementation paths

`vr_guide` currently covers:

- new VR project setup
- PICO Unity hand tracking
- Meta Quest Unity hand tracking
- Meta Quest Unity passthrough
- device debugging
- performance profiling
- store submission
- multiplayer/networking
- locomotion and comfort
- grab, throw, and haptics
- SDK/package upgrades
- playtest and QA
- world-space UI and text
- Unity Editor scene work
- Unreal Editor work
- visionOS native app / spatial UI
- visionOS immersive experience
- visionOS performance profiling
- WebXR/IWSDK runtime verification

Each step has a `stage`, `action`, `officialTool`, and `doneWhen` field. The
agent should show the user the path, then call the official tools themselves;
ParityXR does not run the commands.

## Client configuration

`vr_setup(tool="metavr", client="claude-desktop")` returns a `clientConfig`
block with the target file, format, and ready-to-paste server entry. Supported
client names are `claude-desktop`, `cursor`, `vscode`, `vscode-insiders`,
`claude-code`, `codex`, `dsh`, `android-studio`, and `generic`.

| Client | File / format |
|---|---|
| Claude Desktop | `claude_desktop_config.json` with `mcpServers`; local file is stdio-only |
| Cursor | `.cursor/mcp.json` with `mcpServers` |
| VS Code / Insiders | `.mcp.json` with `mcpServers`; `.vscode/mcp.json` is legacy |
| Claude Code | `.mcp.json` with `mcpServers`; HTTP needs `type: "http"` |
| Codex | `~/.codex/config.toml` with `[mcp_servers.<name>]` |
| DSH | `cordis.patch.yml` with a `dsh-mcp-client` insert |
| Android Studio | `mcp.json` with `httpUrl`; stdio unsupported |
| generic | stdio command/args or HTTP URL |

The generated PICO entry uses `pico-cli knowledge server`, but `pico-cli setup`
already registers `pico-dev-knowledge`; prefer the setup-generated entry and
remove duplicate registrations. Unity writes its relay
configuration from the Editor, and Unreal uses the HTTP endpoint; `vr_setup`
returns a manual note for those cases instead of inventing a relay path.

## Tool index

| Tool | Guide |
|---|---|
| Meta VR CLI | [metavr](#metavr) |
| PICO CLI / knowledge | [pico-cli](#pico-cli) |
| Unity MCP | [Unity MCP](#unity-mcp) |
| Unreal MCP | [Unreal MCP](#unreal-mcp) |
| IWSDK | [IWSDK](#iwsdk) |
| Android Debug Bridge | [adb](#adb) |
| Xcode / visionOS | [Xcode](#xcode-visionos) |
| fold | [fold](#fold) |

## metavr

**Use for:** Meta/Horizon OS docs, Quest devices, logcat, screenshots, UI
automation, Perfetto traces, Store validation, and Meta agent skills.

**Prerequisites:** a terminal/PowerShell; Node.js 18+ for the npm/npx path (the
native installer does not require Node.js); a client that supports stdio MCP.

**Install and connect:**

```powershell
iwr -useb https://developers.meta.com/vr/install-cli/windows/ | iex
metavr --version
metavr init
metavr doctor
```

Or use the current release without a global install:

```bash
npx -y metavr@latest --version
npx -y metavr@latest init
npx -y metavr@latest mcp server
```

Register a specific client:

```bash
npx -y metavr@latest mcp install cursor
npx -y metavr@latest mcp install claude-code
```

**Verify:** the client lists `vr_docs_search`; `metavr device list` shows a
connected headset; `metavr doctor` reports the detected tools.

**First usage:**

```text
vr_docs_search({ query: "passthrough rendering" })
vr_docs_get_page({ url: "<returned URL>" })
device_logcat({ lines: 200 })
device_screenshot({})
perf_trace_capture({ duration: 5000 })
perf_trace_analyze({})
store_submission_validate({})
```

**Common failures:**

- `metavr` not found after the native installer: open a new terminal; the
  Windows installer adds `%USERPROFILE%\.metavr\bin` to PATH.
- Device `unauthorized`: enable Developer Mode and accept the USB debugging
  prompt.
- Client cannot see tools: confirm stdio configuration and restart the client.
- Store command fails: `metavr auth login` and complete the device-code flow.

**Safety:** device, Store, and Editor operations are write actions. Confirm with
the user before running them. Keep the MCP server on loopback.

Source: [Install Meta VR CLI](https://developers.meta.com/vr/essentials/metavr-install/),
[Meta agent skills](https://developers.meta.com/vr/essentials/agent-skills/).

## pico-cli

**Use for:** PICO development knowledge, Spatial/Unity project setup, emulator,
devices, app install/launch, captures, logs, and performance.

**Prerequisites:** Node.js 20+, npm, Git; a PICO region (`cn`, `row`, or `us`);
a supported agent host for `pico-cli setup`, or use `pico-cli knowledge server`
directly after knowledge is installed.

**Install and set up:**

```bash
npm install -g @picoxr/pico-cli
pico-cli --version
pico-cli setup --help
pico-cli setup --region <cn|row|us> --agent-tool <host> --yes
pico-cli knowledge list
pico-cli knowledge doctor
```

`setup` changes user-level state: it installs the general plugin, shared tools,
PICO development knowledge, and the user-level MCP entries
`pico-dev-knowledge`, `pico-spatial-editor`, and `unity-mcp`. Confirm the region
and host with the user first.

**Configure a project:**

```bash
pico-cli project configure --platform <spatial|unity> --project <absolute-path> --yes
pico-cli project detect --project <absolute-path> --format json
```

**Start the knowledge MCP directly:**

```bash
pico-cli knowledge server
```

The server advertises `graph_stats`, `switch_workspace`, and `query_graph`.
Knowledge must be installed before it can answer.

**First usage:**

```text
graph_stats({})
query_graph({ question: "hand tracking", depth: 3, token_budget: 4000 })
switch_workspace({ workspace: "<absolute-workspace>" })
# query, then restore the baseline workspace
pico-cli emulator status
pico-cli device list --format json
pico-cli app install <apk>
pico-cli app launch <package>
pico-cli log
pico-cli capture screenshot
```

**Current common failure:** `No PICO development knowledge installed` or a
missing `graph.json` means setup/knowledge installation is incomplete. Run the
official `pico-cli setup` (with approval), then `pico-cli knowledge doctor`. Do
not guess a knowledge answer or silently switch to another platform.

**Safety:** `setup`, `doctor --fix`, project configure, installs, and device
operations modify state. PICO warns against duplicate MCP registrations. Use the
installed CLI help as the final authority for flags.

Source: [PICO CLI](https://developer.picoxr.com/document/pico-cli/),
[PICO CLI setup guide](https://developer.picoxr.com/document/pico-cli-installation-guide.md).

## Unity MCP

**Use for:** Unity scenes, assets, scripts, Console, and Editor automation.

**Prerequisites:** Unity 6 / 6000.0.66f2+ for the Meta extension path; the
project open in the Editor; an AI client that can start the stdio relay.

**Steps:**

1. Install the Unity AI Assistant package (`com.unity.ai.assistant`) from the
   Package Manager.
2. Open **Edit > Project Settings > AI > Unity MCP** and start the bridge.
3. Start the client and approve the external connection dialog.
4. For Meta XR scenes, install the official Meta XR Unity MCP Extension:

   ```text
   https://github.com/meta-quest/Unity-MCP-Extensions.git
   ```

**Verify:** Project Settings shows the bridge running and the client connected;
the client lists the Unity MCP tools; the Meta extension appears in Packages.

**First usage:** ask the agent to inspect the scene hierarchy before changing
objects, read Console errors before editing scripts, and use the Meta extension
for GameObjects, interactions, and teleport hotspots.

**Common failures:** if the connection dialog does not appear, check
**Project Settings > MCP Server > Other Connections** and accept the pending
connection. If the client sees no tools, confirm the Editor is open and the
bridge is running.

**Safety:** direct external connections require approval. Scene edits are write
actions; confirm them.

Sources: [Unity MCP](https://docs.unity3d.com/Packages/com.unity.ai.assistant@2.6/manual/integration/unity-mcp-get-started.html),
[Meta XR Unity MCP Extension](https://developers.meta.com/vr/documentation/unity/unity-mcp-extension/).

## Unreal MCP

**Use for:** Unreal Editor toolsets, actors, Blueprints, materials, PCG, Niagara,
Sequencer, and automation tests.

**Prerequisites:** Unreal Engine 5.9+ with the experimental Unreal MCP plugin;
the Editor open; a Streamable HTTP MCP client.

**Steps:**

1. **Edit > Plugins**: enable **Unreal MCP** and **All Toolsets**.
2. Restart the Editor.
3. Check **Edit > Editor Preferences > Agentic Workflows > Model Context
   Protocol**. Auto Start Server is on by default and binds to
   `http://127.0.0.1:8000/mcp`.
4. If needed, run `ModelContextProtocol.StartServer` in the console.
5. Point the client at the HTTP endpoint. Tool search returns four discovery
   meta-tools: `list_toolsets`, `describe_toolsets`, `describe_tools`,
   `call_tool`.

**Verify:** the Output Log shows the bind address, and the client can call
`list_toolsets`.

**First usage:**

```text
list_toolsets({})
describe_toolsets({ names: ["EditorToolset"], include_schemas: true })
call_tool({ tool: "<toolset.tool>", arguments: {} })
```

**Notes:** Unreal MCP is **experimental** in 5.9. It supports HTTP/SSE, not
stdio. Keep it on loopback; there is no authentication layer. Run
`ModelContextProtocol.RefreshTools` after tool changes.

Source: [Unreal MCP](https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor).

## IWSDK

**Use for:** WebXR runtime sessions, simulated hands/controllers, browser
evidence, native scene files, ECS state, and UIKitML panels.

**Steps:**

```bash
npx @iwsdk/cli mcp inspect
npx @iwsdk/cli mcp stdio
```

Connect the MCP client to the runtime server. Runtime tools require an active XR
session and the in-page bridge.

**Verify:** `xr_get_session_status` returns a session state; if a session is
offered, call `xr_accept_session`. `browser_screenshot` and
`browser_get_console_logs` return structured evidence.

**First usage:**

```text
xr_get_session_status({})
xr_accept_session({})
browser_screenshot({})
browser_get_console_logs({ count: 100 })
scene_get_state({})
ecs_snapshot({ label: "baseline" })
```

**Notes:** browser profiles are host-browser diagnostics, not device-calibrated
measurements. Verify hand target names on a physical device before relying on
them. The installed CLI is authoritative for schemas.

Source: [IWSDK MCP tools](https://developers.meta.com/vr/documentation/iwsdk/ai/mcp-tools/).

## adb

**Use for:** low-level Android device discovery, install, logs, shell, and file
transfer. Prefer `metavr` or `pico-cli` for VR-specific workflows.

**Steps:**

```bash
adb version
adb devices -l
adb install -r <apk>
adb logcat -d
adb shell <command>
```

**Verify:** the target appears as `device` (not `unauthorized` or `offline`).

**Common failures:** accept the USB debugging prompt; install the vendor USB
driver; use `-s <serial>` with multiple devices.

**Safety:** adb has no authentication beyond USB debugging authorization. Prefer
the official vendor CLI when it covers the operation.

Source: [Android adb](https://developer.android.com/tools/adb),
[Android XR](https://developer.android.com/develop/xr).

## Xcode / visionOS

**Use for:** building and running visionOS apps, SwiftUI/RealityKit scenes,
visionOS Simulator/device testing, and Xcode Instruments profiling.

**Prerequisites:** a Mac with Apple silicon, Xcode, a visionOS simulator
runtime (or a registered Apple Vision Pro), and an Apple developer team for
device signing.

**Steps:**

1. Verify the toolchain:

   ```bash
   xcodebuild -version
   xcode-select -p
   xcrun simctl list devicetypes
   ```

2. Open the `.xcodeproj`/`.xcworkspace`, add or select a visionOS destination,
   and start with a window before adding a volume or immersive space.
3. Build for the simulator:

   ```bash
   xcodebuild -scheme MyVisionApp \
     -destination 'platform=visionOS Simulator,name=Apple Vision Pro' build
   ```

4. Test input, accessibility, privacy permissions, scene transitions, and
   sustained performance on Apple Vision Pro. Use Xcode Instruments for
   frame/GPU/memory evidence; a Mac preview is not device evidence.
5. Import a user-supplied visionOS reference library:

   ```bash
   node scripts/import-visionos.mjs --source /path/to/visionOS-Reference
   node knowledge/build-index.mjs \
     --manifest knowledge/manifest-visionos.jsonl \
     --out knowledge/visionos-index.sqlite \
     --summary knowledge/visionos-index.json
   ```

   Then use `docs_search(namespace="visionos")` or set `PARITYXR_INDEX`.

**Common failures:** Xcode not selected, visionOS runtime not installed, signing
team missing, or running a build on Windows/Linux. visionOS builds require macOS.

**Safety:** ParityXR never installs Xcode, signs an app, deploys to a device, or
runs Instruments for you. Apple/stepinto.vision text remains under the original
terms; see [visionos.md](../reference/visionos.md).

Sources: [Apple visionOS documentation](https://developer.apple.com/documentation/visionos),
[Apple HIG](https://developer.apple.com/design/human-interface-guidelines/designing-for-visionos).

## fold

**Use for:** optional MCP federation, namespace routing, policy, and audit.

`fold` only accepts HTTP upstreams. A stdio MCP server must be wrapped by
`fold-stdio`; the command is fixed at the shim's argv.

**Steps:**

```bash
fold --version
fold --validate --config fold.config.json
fold-stdio --port 8091 -- npx -y metavr@latest mcp server
fold-stdio --port 8092 -- pico-cli knowledge server
fold --config fold.config.json --port 8080
```

Point the client at `http://127.0.0.1:8080/mcp`. With multiple upstreams, tools
are namespaced as `{namespace}__{name}`.

**Windows note:** a `fold.exe` without `fold-stdio` cannot bridge stdio servers. Without
that sidecar, configure the official MCP servers directly in the client instead
of trying to launch them through fold.

**Safety:** `fold-stdio` executes the child command fixed at startup. Keep it on
loopback or use a bearer token. Namespaces are required with multiple upstreams.
Do not expose a local gateway without authentication.

Sources: [fold stdio](https://docs.fold.run/stdio/),
[fold configuration](https://docs.fold.run/configuration/).

## What ParityXR does not do

- It does not install or sign in to these tools.
- It does not proxy or re-expose their tools by default.
- It does not run device, Editor, Store, or setup commands.
- It does not claim a tool is ready when `vr_toolchain` reports
  `missing`, `setup-required`, or `not-detected`.
- It returns the official path and evidence requirement, then hands control back
  to the user or the official MCP server.
