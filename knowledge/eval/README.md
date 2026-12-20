# Evaluation snapshots

This directory contains historical evaluation records for the local knowledge
service. They are useful for understanding how the retrieval tools were tested,
but they are **not** a statement of current corpus size or coverage.

- The evaluations were run against different corpus snapshots. Counts in the
  files (for example 3,626, 5,962, or 5,965) reflect those snapshots.
- The current corpus status is in [../README.md](../README.md),
  [../coverage.json](../coverage.json), and
  [../../docs/reference/corpus.md](../../docs/reference/corpus.md).
- References to external verification projects and local audit artifacts have
  been generalized for public distribution. They are not reproducible from this
  repository alone.
- Older snapshots may refer to the previous MCP server name
  `parityxr-knowledge`; the current `serverInfo.name` is `parityxr`.
- Quoted documentation is limited to short excerpts with source URLs; it is not a
  substitute for the upstream license terms.

Run `node knowledge/search.mjs --stats` or call `docs_stats` to see the current
index.
