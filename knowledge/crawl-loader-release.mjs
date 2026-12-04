#!/usr/bin/env node
// knowledge/crawl-loader-release.mjs - fetch official OpenXR SDK release notes.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const API = "https://api.github.com/repos/KhronosGroup/OpenXR-SDK/releases/tags/release-1.1.48";
const HTML = "https://github.com/KhronosGroup/OpenXR-SDK/releases/tag/release-1.1.48";
const OUT = "knowledge/corpus/openxr/releases";
const MANIFEST = "knowledge/manifest-openxr-loader.jsonl";
const VERSION = "1.1.48";
const TITLE = "OpenXR SDK 1.1.48 release notes";

function frontmatter(fields) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(fields)) lines.push(k + ": " + JSON.stringify(v == null ? "" : String(v)));
  lines.push("---", "");
  return lines.join("\n");
}
async function main() {
  const res = await fetch(API, { headers: { "user-agent": "ParityXR-corpus/0.1", accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const release = await res.json();
  const body = String(release.body || "");
  if (!body.includes("16KB")) throw new Error("release notes missing 16KB marker");
  const fetchedAt = new Date().toISOString();
  mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, "OpenXR-SDK-1.1.48.md");
  const doc = frontmatter({ source: "khronos", url: HTML, path: "releases/OpenXR-SDK-1.1.48", title: TITLE, version: VERSION, updated_at: release.published_at || "", fetched_at: fetchedAt }) + body + "\n";
  writeFileSync(file, doc);
  writeFileSync(MANIFEST, JSON.stringify({ id: "openxr:releases/OpenXR-SDK-1.1.48", source: "khronos", namespace: "openxr", engine: "spec", url: HTML, path: "releases/OpenXR-SDK-1.1.48", title: TITLE, version: VERSION, updated_at: release.published_at || "", fetched_at: fetchedAt, chars: body.length, hash: createHash("sha256").update(doc).digest("hex"), file: file.replace(/\\/g, "/") }) + "\n");
  console.log("DONE loader release chars=" + body.length);
}
main().catch((e) => { console.error("FATAL: " + e.stack); process.exit(1); });
