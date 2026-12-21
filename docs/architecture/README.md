# Architecture notes

> Status: draft. The platform playbooks are working notes, not final conclusions.
> Current product documentation starts at [docs/README.md](../README.md).

This directory is for architecture decisions that should be made before writing
VR/XR application code: engine/runtime choice, rendering and composition, input,
media, lifecycle, permissions, and cross-platform boundaries.

The same workflow is available through the MCP server as the read-only `vr_*`
tools — `vr_plan`, `vr_capabilities`, `vr_compare`, `vr_checklist`,
`vr_troubleshoot`, `vr_compatibility`, `vr_migration`, `vr_toolchain`,
`vr_guide`, `vr_setup`, `vr_verify`, `vr_learn`, and `vr_project_audit`. See
[VR development tools](../reference/vr-tools.md) and
[official toolchain routing](../reference/official-tooling.md).

## Files

- [intake.md](intake.md) — requirement clarification checklist for a new project.
- [ADR-template.md](ADR-template.md) — architecture decision record template.
- [adr/README.md](adr/README.md) — where accepted ADRs live.
- [playbooks/openxr-native.md](playbooks/openxr-native.md) — native OpenXR path.
- [playbooks/unity.md](playbooks/unity.md) — Unity + OpenXR path.
- [playbooks/unreal.md](playbooks/unreal.md) — Unreal + OpenXR path.
- [../../skills/vr-project-architect/SKILL.md](../../skills/vr-project-architect/SKILL.md) — optional agent workflow (intake → ADR → implementation).

## Workflow

1. Read the intake checklist and clarify platform, devices, distribution, and
   features.
2. Use a playbook to form at least two candidate architectures.
3. Write an ADR with official sources for each technical claim.
4. Review and accept the ADR before API/example research and implementation.
5. Cite OpenXR standard behavior separately from Meta-specific and PICO-specific
   behavior.

## Roadmap

- Add WebSpatial, PICO Spatial, and Godot playbooks.
- Expand the curated platform × engine × capability matrix with cited sources
  behind `vr_capabilities`.
- Add an architecture evaluation set separate from the API evaluation set.
