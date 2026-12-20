# Architecture Decision Records

This directory holds project architecture decision records (ADRs).

Use [`../ADR-template.md`](../ADR-template.md) as the starting point. Name files:

```text
<project>-<yyyy-mm-dd>-<short-title>.md
```

Example:

```text
my-vr-app-2026-12-20-runtime-and-rendering.md
```

Rules:

- Compare at least two viable options before recommending one.
- Put official sources next to each technical claim.
- Separate OpenXR standard behavior from Meta-specific and PICO-specific behavior.
- Record the decision status (`proposed`, `accepted`, `superseded`, or
  `rejected`) and the date.
- Do not write production code before the relevant ADR is accepted.
