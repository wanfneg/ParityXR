# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Five MCP prompts: `vr-start`, `vr-implement`, `vr-debug`, `vr-ship`, and
  `vr-verify` for user-controlled workflow entry points.
- `vr_doctor` for read-only diagnosis of the runtime, index, registry, prompts,
  project MCP config, and official CLI readiness.
- Optional local `visionos` corpus import (`scripts/import-visionos.mjs`) with a
  normalized manifest, source-preserving Markdown, and a gitignored local index.
- visionOS platform/engine profiles, spatial-UI/eye-hand/immersive-space/SharePlay
  capabilities, visionOS checklists, app/immersive/performance workflows, and
  Xcode/visionOS toolchain routing.
- Game-development workflows for multiplayer, locomotion/comfort, grab/throw
  and haptics, SDK upgrades, playtests, and world-space UI.
- Game capabilities and checklist stages: networking, locomotion, persistence,
  world-space UI, lifecycle, IAP, gameplay, and release.
- Per-client `clientConfig` output in `vr_setup` for Claude Desktop, Cursor,
  VS Code, Claude Code, Codex, DSH, Android Studio, and generic clients.
- Data validation in `npm run check` plus a Windows CI smoke job.

### Changed

- `docs_fetch` now returns a bounded window with `maxChars`/`offset` and
  `totalChars`/`truncated`/`nextOffset`, preventing context overflow.
- Platform comparison values are now curated per dimension rather than falling
  back to strengths.
- Reverse migration paths now use destination-first phases rather than a
  reversed dependency order.
- Official-tool status is more explicit: `not-probed`, `available-via-npx`,
  `project-ready`, and `not-a-project` are distinct from missing/ready.

### Fixed

- `vr_verify` no longer treats tutorial routes or local OpenXR spec evidence as
  vendor-tool verification, and `mustCall`/`mustRun`/`mustFetch` separate
  callables from prose/CLI work.
- `vr_toolchain` no longer reports healthy projects as missing when probes are
  disabled, and Unity/Unreal/IWSDK installation states no longer conflate
  project detection with installed tooling.
- `vr_project_audit` now rejects file paths and empty project roots, checks
  Unreal MCP plugin markers, and no longer treats every PICO project as Android.
- Official routing handles common symptoms such as black screen and stutter;
  client config no longer sends HTTP entries to Claude Desktop or uses the
  deprecated VS Code shape.
- `docs_fetch` returns actionable errors for missing keys and out-of-range
  offsets; `fold` detection is package-relative and rejects GNU coreutils
  `fold`; Claude Desktop paths are platform-correct.

## [0.3.0] - 2026-12-21

### Added

- Official-toolchain control plane: `vr_toolchain`, `vr_guide`, `vr_setup`,
  `vr_verify`, `vr_learn`, and `vr_project_audit`.
- Task-level implementation workflows for new projects, hand tracking,
  passthrough, device debugging, performance, store submission, Unity/Unreal
  Editor work, and WebXR runtime verification.
- `data/official-tooling.json` with routes and setup metadata for Meta `metavr`,
  PICO `pico-cli`/`pico-dev-knowledge`, Unity MCP, Unreal MCP, IWSDK, adb,
  OpenXR, and fold.
- `data/official-guides.json`, `data/official-workflows.json`, and
  `docs/guides/official-tools.md` with detailed install, connect, verification,
  usage, troubleshooting, and security steps for each official tool.
- Read-only detection of installed CLIs, PICO knowledge state, project markers,
  and MCP configuration.
- Official-first verification output on the seven VR decision tools, including
  `officialTools` and a `verification` policy.
- Official learning paths for Meta, PICO, Unity, Unreal, WebXR, and OpenXR.
- Documentation for direct official MCP integration, PICO setup, the Meta
  `metavr` toolset, and the `fold`/`fold-stdio` limitation.

### Changed

- The exposed tool count is 20: six documentation tools, seven VR decision
  tools, and seven official-tooling tools.
- Server instructions now require official tool routing and `vr_verify` before
  definitive API, capability, permission, version, or Store claims.
- README and MCP client docs now describe ParityXR as an official-first control
  plane, not only a documentation search service.

### Fixed

- VR helper tools now expose the exact official tool to call and mark claims as
  `official-required` instead of implying platform support from local snippets.

## [0.2.0] - 2026-12-21

### Added

- Seven VR development tools: `vr_plan`, `vr_capabilities`, `vr_compare`,
  `vr_checklist`, `vr_troubleshoot`, `vr_compatibility`, and `vr_migration`.
  They cover architecture, capability research, option comparison, stage
  checks, troubleshooting, version compatibility, and migration.
- A curated `data/vr-playbook.json` with engine and platform profiles,
  capability considerations, checklists, troubleshooting patterns,
  compatibility notes, migration routes, and official source links.
- A shared tool registry used by both stdio and HTTP transports.
- Server instructions and tool descriptions with explicit routing and trigger
  guidance so clients can call the VR tools proactively.
- Standard public-project files: Apache-2.0 license, notice, attribution,
  contributing guide, code of conduct, security policy, issue and pull-request
  templates, and CI.
- A synthetic fixture corpus and fixture-based MCP tests that run without the
  private documentation corpus.
- A bundled, CC-BY-4.0 OpenXR API Reference starter index. The servers use it
  when no full index is available, so a fresh npm install can search OpenXR
  immediately.
- Documentation for client setup, configuration, tools, corpus status, and
  release steps, plus a dedicated VR tools reference.

### Changed

- The README now positions ParityXR as a VR development knowledge gateway, not
  only a documentation search service.
- The exposed tool count is 13: six documentation tools and seven VR development
  tools.
- The npm package is now publishable (`private` removed) and exposes
  `parityxr`, `parityxr-mcp`, `parityxr-http`, `parityxr-index`, and
  `parityxr-search` binaries.
- `knowledge/build-index.mjs` accepts `--manifest`, `--out`, and `--summary`.
- The MCP `serverInfo.name` is now `parityxr` (previously `parityxr-knowledge`).
- The HTTP server uses a constant-time bearer-token comparison.
- `docs_search` enforces the documented `limit` maximum of 20.

### Fixed

- Public documentation no longer contains private machine paths, private
  repository names, or claims that the repository is still private.
- Corpus counts and source/namespace tables now use a single 5,965-document
  snapshot.
- Link-only GitHub stubs describe the project's distribution policy rather than
  asserting an upstream license prohibition.
- Docker builds now include the shared tool registry and VR playbook modules.

## [0.1.1] - 2026-12-21

### Changed

- The README and npm installation instructions now reflect the published
  package.
- Release status and npm badge are shown in both English and Chinese READMEs.

## [0.1.0] - 2026-12-20

### Added

- Local-first MCP server for VR/XR documentation with SQLite FTS5 search.
- Six tools: `docs_search`, `meta_docs_search`, `pico_docs_search`,
  `openxr_docs_search`, `docs_fetch`, and `docs_stats`.
- Four data namespaces: `meta`, `pico`, `openxr`, and `android`.
- stdio and Streamable HTTP transports.
- Optional `fold` gateway configuration for federating Meta/PICO documentation
  upstreams.
- Corpus tooling for OpenXR, PICO, GitHub, and Android sources, plus a
  metadata-only link catalog.
- Apache-2.0 licensing and upstream attribution documentation.

[Unreleased]: https://github.com/wanfneg/ParityXR/commits/main
[0.3.0]: https://www.npmjs.com/package/parityxr/v/0.3.0
[0.2.0]: https://www.npmjs.com/package/parityxr/v/0.2.0
[0.1.1]: https://www.npmjs.com/package/parityxr/v/0.1.1
[0.1.0]: https://www.npmjs.com/package/parityxr/v/0.1.0
