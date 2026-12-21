# Release checklist

ParityXR is prepared for an npm/GitHub release. This checklist covers versioning,
verification, publication, and post-release updates.

Do not publish from a dirty or unverified checkout.

## 1. Prepare the version

1. Update `version` in `package.json`.
2. Update `version` in `server.json` to the same value.
3. Add a `CHANGELOG.md` entry with the date and user-facing changes.
4. Sync the lockfile:

   ```bash
   npm install --package-lock-only
   ```

5. Confirm the npm name is still available if this is the first release:

   ```bash
   npm view parityxr version
   ```

   A `404` response means the name is still available.

## 2. Verify

```bash
npm ci
npm run check
npm test
npm run verify:distribution
npm pack --dry-run
```

With the full local corpus:

```bash
node knowledge/build-index.mjs
node knowledge/audit-integrity.mjs
npm run test:corpus
```

Expected:

- Fixture tests pass without the corpus.
- A stdio smoke test lists 20 tools, including the seven VR decision tools and
  the seven official-tooling tools; `prompts/list` lists five prompts; the
  visionOS importer smoke test passes.
- `scripts/validate-data.mjs` passes (routes, guides, workflows, versions, and
  registry/prompt names).
- The distribution check reports no forbidden files.
- `npm pack --dry-run` lists `LICENSE`, `NOTICE`, `ATTRIBUTION.md`, `README.md`,
  `README.zh-CN.md`, `server.json`, the server entry points,
  `knowledge/prompts.mjs`, `scripts/import-visionos.mjs`,
  `data/vr-playbook.json`, `data/official-tooling.json`,
  `data/official-guides.json`, `data/official-workflows.json`, and
  `knowledge/catalog/links.jsonl`.
- The audit reports zero missing files, zero hash mismatches, and zero orphans.

## 3. Commit and tag

```bash
git add -A
git commit -m "release: vX.Y.Z"
git tag vX.Y.Z
git push origin main
git push origin vX.Y.Z
```

Use annotated tags if your release process expects them.

## 4. Publish to npm

The package has `publishConfig.access: "public"`. Authenticate first:

```bash
npm login
npm publish
```

For provenance, publish from a trusted CI workflow with OIDC rather than a local
machine. npm records provenance only when the publish runs in a supported CI
environment.

After publishing:

```bash
npm view parityxr version
npx parityxr --help
```

The package includes the single-document OpenXR starter index. Users can set
`PARITYXR_INDEX` to a full local index for Meta/PICO/Android coverage.

## 5. MCP registry metadata

`server.json` follows the MCP registry schema `2025-12-11`. Submit or update it
using the registry's publisher tooling and the same version as the npm package.
The registry entry declares:

- npm package `parityxr`
- stdio transport
- optional `PARITYXR_INDEX` environment variable for a full local index

Do not announce the registry entry until the npm package is actually available.

## 6. GitHub release

Create a GitHub release for the tag. Include:

- a short summary;
- installation instructions;
- the corpus/data caveat;
- breaking changes, if any;
- a link to `CHANGELOG.md`.

## 7. Post-release updates

- Replace the "publication pending" note in `README.md` and
  `README.zh-CN.md` with the published version.
- Add or update the npm badge.
- Update `docs/mcp-clients.md` and its Chinese mirror if the install command
  changes.
- Confirm the MCP registry entry resolves to the published package.

## 8. Optional Docker image

The Dockerfile is an optional packaging path. It includes the OpenXR starter
index. If you publish an image, tag it with the release version and document how
to mount or select a full index.

## Rollback

If a release is broken:

1. Deprecate the npm version with a message that points to the fixed version.
2. Do not delete a published version; publish a patch instead.
3. Update the GitHub release notes with the known issue and the fixed version.
