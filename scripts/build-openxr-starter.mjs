#!/usr/bin/env node
// scripts/build-openxr-starter.mjs - rebuild the redistributable OpenXR starter index.
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = path.join(root, "knowledge", "manifest-openxr-man.jsonl");
const buildIndex = path.join(root, "knowledge", "build-index.mjs");
const output = path.join(root, "data", "openxr-starter.sqlite");
const metadata = path.join(root, "data", "openxr-starter.json");

if (!readFileSync(manifest, "utf8").includes('"path":"man/html/openxr.html"')) {
  throw new Error("OpenXR API Reference entry not found in " + manifest);
}

const entry = readFileSync(manifest, "utf8")
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .find((item) => item.path === "man/html/openxr.html");

if (!entry) throw new Error("OpenXR API Reference entry not found");

const temp = mkdtempSync(path.join(os.tmpdir(), "parityxr-starter-"));
const tempManifest = path.join(temp, "manifest.jsonl");
const tempSummary = path.join(temp, "summary.json");
writeFileSync(tempManifest, JSON.stringify(entry) + "\n");

const build = spawnSync(process.execPath, [
  buildIndex,
  "--manifest", tempManifest,
  "--out", output,
  "--summary", tempSummary,
  "--tokenizer", "unicode61",
], { stdio: "inherit" });

rmSync(temp, { recursive: true, force: true });
if (build.status !== 0) throw new Error("starter index build failed");

const bytes = readFileSync(output);
const sha256 = createHash("sha256").update(bytes).digest("hex");
writeFileSync(metadata, JSON.stringify({
  name: "OpenXR API Reference starter index",
  generatedAt: new Date().toISOString(),
  documents: 1,
  documentId: entry.id,
  source: entry.url,
  license: entry.license || "CC-BY-4.0",
  tokenizer: "unicode61",
  bytes: bytes.length,
  sha256,
}, null, 2) + "\n");

console.log("Wrote " + path.relative(root, output) + " (" + bytes.length + " bytes, sha256 " + sha256 + ")");
