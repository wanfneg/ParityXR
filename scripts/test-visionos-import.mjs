#!/usr/bin/env node
// scripts/test-visionos-import.mjs - smoke-test the optional visionOS importer.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temp = mkdtempSync(path.join(os.tmpdir(), "parityxr-visionos-"));
const source = path.join(temp, "visionOS-Reference");
const manifest = path.join(temp, "manifest-visionos.jsonl");
const corpus = path.join(temp, "corpus");
const index = path.join(temp, "visionos.sqlite");
const summary = path.join(temp, "visionos.json");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  mkdirSync(path.join(source, "apple-hig"), { recursive: true });
  mkdirSync(path.join(source, "summaries"), { recursive: true });
  writeFileSync(path.join(source, "catalog.json"), JSON.stringify([
    {
      file: "apple-hig/windows.txt",
      folder: "apple-hig",
      title: "Windows",
      source: "https://developer.apple.com/tutorials/data/design/human-interface-guidelines/windows.json",
      category: "Components",
      visionos_relevance: "high",
      summary: "Windows in visionOS use glass and a close button.",
      tags: ["windows", "visionos"],
    },
  ], null, 2));
  writeFileSync(path.join(source, "apple-hig", "windows.txt"), [
    "TITLE: Windows",
    "SOURCE: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/windows.json",
    "",
    "Windows in visionOS use glass and a close button.",
    "Ornaments float beside a window.",
  ].join("\n"));
  writeFileSync(path.join(source, "summaries", "guide.md"), "# visionOS guide\n\nA local distilled note.\n");

  const importer = spawnSync(process.execPath, [
    path.join(root, "scripts", "import-visionos.mjs"),
    "--source", source,
    "--manifest", manifest,
    "--corpus", corpus,
  ], { cwd: root, encoding: "utf8" });
  assert(importer.status === 0, "importer failed: " + (importer.stderr || importer.stdout));

  const build = spawnSync(process.execPath, [
    path.join(root, "knowledge", "build-index.mjs"),
    "--manifest", manifest,
    "--out", index,
    "--summary", summary,
  ], { cwd: root, encoding: "utf8" });
  assert(build.status === 0, "index build failed: " + (build.stderr || build.stdout));

  const db = new DatabaseSync(index);
  const count = db.prepare("SELECT COUNT(*) AS n FROM docs").get().n;
  const row = db.prepare("SELECT id, title, url, namespace FROM docs WHERE id = ?").get("visionos:apple-hig/windows");
  assert(count === 2, "expected 2 imported docs, got " + count);
  assert(row.namespace === "visionos" && row.title === "Windows", "visionOS row metadata missing");
  assert(row.url === "https://developer.apple.com/design/human-interface-guidelines/windows", "visionOS human URL not normalized");
  const search = db.prepare("SELECT id FROM docs_fts WHERE docs_fts MATCH ?").all('"ornaments"');
  assert(search.length === 1, "visionOS FTS search failed");
  db.close();
  console.log("PASS visionOS importer and namespace");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
