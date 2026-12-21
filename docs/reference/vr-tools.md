# VR development tools

ParityXR exposes fourteen read-only VR development tools alongside the six
documentation tools. Seven are decision frameworks for architecture, capability
research, comparison, stage checklists, troubleshooting, compatibility, and
migration. Seven are official-tooling tools: `vr_toolchain`, `vr_guide`,
`vr_setup`, `vr_verify`, `vr_learn`, `vr_project_audit`, and `vr_doctor`.

These tools are decision and verification frameworks, not code generators. They
return engineering considerations, checks, local documentation evidence,
official tool routes, and a `nextTools` list. They do not assert platform support
without evidence.

## Routing

Use the first matching tool before answering from memory:

| Request | Tool |
|---|---|
| Which engine/runtime should we use? How should we architect this? | `vr_plan` |
| Does Meta/PICO/PC VR/WebXR support hand tracking, passthrough, anchors, or another capability? | `vr_capabilities` |
| Unity vs Unreal vs OpenXR native vs PICO Spatial vs WebXR vs Godot? | `vr_compare` |
| What should we check for input, rendering, performance, comfort, gameplay, store, QA, or release? | `vr_checklist` |
| visionOS window/immersive space, eye/hand input, SwiftUI/RealityKit? | `vr_guide` + `docs_search(namespace="visionos")` |
| Black screen, crash, tracking loss, stutter, build failure, store rejection? | `vr_troubleshoot` |
| Are OpenXR/SDK/plugin/Android versions compatible? | `vr_compatibility` |
| How do we port between engines, platforms, or PC VR and standalone? | `vr_migration` |
| ParityXR itself looks misconfigured, or the index/tool list is wrong? | `vr_doctor` |
| Is `metavr`/`pico-cli`/Unity MCP/Unreal MCP/IWSDK installed and ready? | `vr_toolchain` |
| How do I implement this feature with official tools? | `vr_guide` |
| How do I install, connect, verify, and use an official tool? | `vr_setup` |
| Is this API/capability/version claim actually verified? | `vr_verify` |
| What is the official tutorial or first-project path? | `vr_learn` |
| Is this Unity/Unreal/PICO/WebXR project configured for official tooling? | `vr_project_audit` |
| Exact API signature, flag, permission, or version wording? | `docs_search`, then `docs_fetch` |

The server's `initialize.instructions` contains the same routing rules, and
every tool description states when it should be used.

## Common output contract

Most tools return some subset of:

```json
{
  "summary": "Human-readable starting point.",
  "recommendation": {},
  "questions": [],
  "checks": [],
  "sections": [],
  "evidence": [
    {
      "id": "openxr:man/html/XrSwapchainCreateInfo.html",
      "title": "XrSwapchainCreateInfo",
      "namespace": "openxr",
      "engine": "spec",
      "version": "1.1",
      "url": "https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrSwapchainCreateInfo.html",
      "snippet": "..."
    }
  ],
  "nextTools": ["docs_fetch", "vr_checklist"],
  "caveat": "Verify against current official documentation."
}
```

`evidence` is produced by local FTS5 search. With the bundled one-document
OpenXR starter, most Meta/PICO/engine queries return no evidence; the tool still
returns its framework and says what to verify. With a full local corpus, the
same calls can return Meta, PICO, OpenXR, and Android pages.

## `vr_plan`

Builds an architecture starting point: candidate engines/runtimes, fit reasons,
tradeoffs, open questions, and an ADR outline.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `project` | string | yes | What is being built. |
| `targetPlatforms` | string[] | no | `meta-quest`, `pico`, `pcvr`, `webxr`, `visionos`. |
| `teamSkills` | string[] | no | `unity`, `csharp`, `unreal`, `cpp`, `native`, `kotlin`, `web`, and similar. |
| `features` | string[] | no | Hand tracking, passthrough, anchors, and similar. |
| `distribution` | string | no | `store`, `enterprise`, `sideload`, `web`, or `prototype`. |
| `constraints` | string | no | Performance, comfort, team, or timeline constraints. |

Example:

```json
{
  "name": "vr_plan",
  "arguments": {
    "project": "A hand-tracked VR training app for one room-scale trainee",
    "targetPlatforms": ["pico"],
    "teamSkills": ["unity", "csharp"],
    "features": ["hand tracking", "spatial anchors"],
    "distribution": "enterprise"
  }
}
```

Response keys: `summary`, `recommendation`, `candidates`, `openQuestions`,
`adrOutline`, `evidence`, `performanceBudget`, `officialTools`, `verification`,
`nextTools`, `caveat`.

The recommendation is a starting point, not a substitute for a team-specific
ADR. The tool never claims that a capability is available; use
`vr_capabilities` and the official docs for that.

## `vr_capabilities`

Researches one capability on a platform and/or engine. The status is always
`check-docs`; the output is a research checklist plus local evidence.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `feature` | string | yes | `hand tracking`, `passthrough`, `spatial anchors`, `scene mesh`, and similar. |
| `platform` | string | no | `meta-quest`, `pico`, `pcvr`, `webxr`, `visionos`. |
| `engine` | string | no | `unity`, `unreal`, `openxr-native`, `pico-spatial`, `webxr`, `visionos-native`, `godot`. |

Response keys: `summary`, `capability`, `platform`, `engine`, `status`,
`questions`, `evidence`, `sources`, `nextTools`, `caveat`.

The bundled playbook covers hand, eye, face, and body tracking; passthrough;
scene mesh; spatial anchors; plane and marker tracking; foveated rendering;
composition layers; haptics; spatial audio; and WebXR capabilities.

## `vr_compare`

Compares engines, runtimes, or platforms across performance, ecosystem,
iteration speed, portability, build size, team fit, and platform access.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `options` | string[] | yes | At least two: `unity`, `unreal`, `openxr-native`, `pico-spatial`, `webxr`, `godot`, or a platform. |
| `dimensions` | string[] | no | Override the default dimensions. |

Response keys: `summary`, `options` (each with `values`), `tradeoffs`,
`recommendation`, `evidence`, `nextTools`, `caveat`.

## `vr_checklist`

Returns stage-based engineering checks. Stages: `intake`, `architecture`,
`input`, `rendering`, `performance`, `comfort`, `store`, `qa`, `gameplay`,
`release`, `visionos`, or `all`.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `stage` | string | no | Default `all`. |
| `platform` | string | no | Adds platform-specific documentation queries. |
| `engine` | string | no | Adds engine-specific documentation queries. |

Response keys: `summary`, `platform`, `engine`, `sections`,
`performanceBudget`, `evidence`, `officialTools`, `verification`, `nextTools`,
`caveat`. Each section contains `stage`, `items`, and `queries`.
`performanceBudget` is populated for `performance`, `gameplay`, or `all` stages
and carries refresh-rate/frame-time targets plus thermal-soak notes.

## `vr_troubleshoot`

Matches a reported symptom against a curated troubleshooting playbook and
returns likely causes, ordered checks, and documentation evidence.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `symptom` | string | yes | Black screen, crash on launch, controller tracking, stutter, build failure, store rejection, and similar. |
| `platform` | string | no | Target platform. |
| `engine` | string | no | Engine/runtime. |
| `runtimeVersion` | string | no | Exact runtime or SDK version. |

Response keys: `summary`, `matchedIssue`, `likelyCauses`, `checks`, `evidence`,
`nextTools`, `caveat`.

`matchedIssue.confidence` is `candidate-match` or `unclassified`. This is a
diagnostic checklist, not a confirmed diagnosis. Collect logs and a minimal
repro before changing code.

## `vr_compatibility`

Returns version-separation notes and checks for OpenXR, PICO, Meta, Unity,
Unreal, Android packaging, or visionOS/Xcode.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `component` | string | yes | `openxr`, `pico`, `meta`, `unity`, `unreal`, `android`, or `visionos`. |
| `version` | string | no | Exact version to include in queries. |

Response keys: `summary`, `component`, `status` (`verify`), `notes`, `checks`,
`evidence`, `sources`, `nextTools`, `caveat`.

There is no hardcoded compatibility matrix. The tool explicitly separates
specification, loader, runtime, SDK, engine-plugin, and Android packaging
versions, then points to the current docs.

## `vr_migration`

Builds a migration plan between engines, runtimes, or platforms.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `from` | string | yes | Current engine, runtime, or platform. |
| `to` | string | yes | Destination. |
| `scope` | string | no | Migration scope or constraints. |

Response keys: `summary`, `route` (`direct`, `reverse`, or `generic`),
`directionNote`, `phases`, `risks`, `checks`, `evidence`, `nextTools`, `caveat`.

Curated routes include Unity ↔ Unreal, Unity → OpenXR native, Meta ↔ PICO,
PC VR → standalone, and WebXR → native.

## `vr_toolchain`

Read-only discovery and routing for the official tools.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `task` | string | no | Task or symptom to route. |
| `platform` | string | no | `meta-quest`, `pico`, `pcvr`, `webxr`, `visionos`. |
| `engine` | string | no | `unity`, `unreal`, `openxr-native`, `pico-spatial`, `webxr`, `visionos-native`. |
| `projectRoot` | string | no | Project directory to inspect. |
| `probe` | boolean | no | Probe installed CLI knowledge state; default true. |

Response keys: `summary`, `status`, `tools`, `routes`, `project`,
`recommendations`, `verification`, `nextTools`. It detects `metavr`,
`pico-cli`, adb, Xcode/visionOS, fold, and project markers; it never installs or
signs in.

## `vr_guide`

Maps a concrete goal to an ordered implementation workflow.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `goal` | string | yes | Feature or stage, e.g. hand tracking, passthrough, performance, store. |
| `platform` | string | no | Target platform. |
| `engine` | string | no | Engine/runtime. |
| `stage` | string | no | Filter to one stage such as `implement` or `validate`. |
| `projectRoot` | string | no | Project context. |
| `client` | string | no | Client name: claude-desktop, cursor, vscode, vscode-insiders, claude-code, codex, dsh, android-studio, generic. |
| `probe` | boolean | no | Read-only readiness probe. |

Response keys: `goal`, `stage`, `allowedStages`, `stageError`, `flow`,
`toolchain`, `project`, `workflow`, `routes`, `officialTools`, `verification`,
`learning`, `docs`, `client`, `clientConfig`, `nextTools`. Each workflow step has `stage`,
`title`, `action`, `officialTool`, and `doneWhen`. `officialTool` is a human-readable
handoff label; it may contain a tool chain or CLI name, so dispatch on
`officialTools`/`routes` for callable ids and use `workflow` for the ordered plan.

## `vr_setup`

Returns the detailed setup and first-use guide for an official tool.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `tool` | string | no | `metavr`, `pico-cli`, `unity-mcp`, `unreal-mcp`, `iwsdk`, `adb`, `xcode`, `fold`. |
| `platform` | string | no | Used to resolve the guide when `tool` is omitted; includes `visionos`. |
| `engine` | string | no | Used to resolve the guide when `tool` is omitted; includes `visionos-native`. |
| `task` | string | no | Used to resolve the guide when `tool` is omitted. |
| `client` | string | no | Client name for configuration notes. |
| `projectRoot` | string | no | Project context. |
| `probe` | boolean | no | Read-only readiness probe for CLI tools. |

Response keys: `summary`, `tool`, `title`, `readiness`, `client`,
`clientConfig`, `supportedClients`, `prerequisites`, `steps`, `verify`, `usage`,
`troubleshooting`, `warnings`, `sources`, `nextTools`.

## `vr_verify`

Turns a claim into a verification task.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `claim` | string | yes | API, capability, permission, version, or store claim. |
| `platform` | string | no | Target platform. |
| `engine` | string | no | Engine/runtime. |
| `version` | string | no | Exact SDK/runtime/spec version. |

Response keys: `claim`, `status` (`official-required`,
`local-evidence-only`, or `needs-verification`), `officialTools`, `mustCall`,
`mustRun`, `mustFetch`, `steps`, `localEvidence`, `answerPolicy`,
`verification`, `nextTools`.

## `vr_learn`

Returns the official tutorial sequence.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `platform` | string | no | Target platform. |
| `engine` | string | no | Engine/runtime. |
| `goal` | string | no | Learning goal or feature. |

Response keys: `summary`, `steps`, `officialTools`, `evidence`, `nextTools`.
Each step includes `title`, `stage`, `url`, `why`, `doneWhen`, and
`officialTools`.

## `vr_doctor`

Read-only installation diagnosis.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `projectRoot` | string | no | Project directory to inspect for markers and MCP config. |
| `probe` | boolean | no | Run installed-CLI probes; default `false` for a cheap check. |

Returns runtime, index path/document counts, package/tool/prompt counts, project
markers and MCP configs, compact official-tool status, checks with actions, and
`nextActions`. Use it for first-run support and when a tool list or index looks
wrong.

## `vr_project_audit`

Read-only project marker audit.

| Argument | Type | Required | Notes |
|---|---|---|---|
| `projectRoot` | string | yes | Project directory. |
| `platform` | string | no | Expected platform. |
| `engine` | string | no | Expected engine. |

It checks Unity (`ProjectVersion.txt`, `Packages/manifest.json`), Unreal
(`*.uproject`, `Config/DefaultEngine.ini`), PICO (`.pico-env.json`, Gradle),
Android (`AndroidManifest.xml`, Gradle), WebXR (`iwsdk.config.json`,
`public/scenes`), and MCP config files. It does not modify the project.

## Playbook data

The curated decision data lives in [`data/vr-playbook.json`](../../data/vr-playbook.json).
It contains engine profiles, platform profiles, capability considerations,
checklists, troubleshooting patterns, compatibility notes, migration routes,
and official source links. It does not copy upstream documentation bodies.

Official commands, MCP tool names, setup steps, tutorials, and the
`fold`/stdio limitation live in
[`data/official-tooling.json`](../../data/official-tooling.json). The task-level
implementation paths returned by `vr_guide` live in
[`data/official-workflows.json`](../../data/official-workflows.json).

The playbook is part of the npm package and is Apache-2.0 project content.
Official docs remain under their own licenses; see
[ATTRIBUTION.md](../../ATTRIBUTION.md).

## Through the optional `fold` gateway

The knowledge namespace is `vr`, so every name is prefixed once more:

```text
vr__vr_plan
vr__vr_capabilities
vr__vr_compare
vr__vr_checklist
vr__vr_troubleshoot
vr__vr_compatibility
vr__vr_migration
vr__vr_toolchain
vr__vr_guide
vr__vr_setup
vr__vr_verify
vr__vr_learn
vr__vr_project_audit
```

Direct stdio and direct HTTP use the unprefixed names.
