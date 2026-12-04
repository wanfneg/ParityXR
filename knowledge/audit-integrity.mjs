#!/usr/bin/env node
// knowledge/audit-integrity.mjs - read-only integrity audit across all manifests and corpus.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const KNOW = "knowledge";
const manifests = readdirSync(KNOW).filter((f) => /^manifest.*\.jsonl$/.test(f)).sort();
const entries = [];
const errors = [];
for (const manifest of manifests) {
  const lines = readFileSync(path.join(KNOW, manifest), "utf8").split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    try { entries.push(Object.assign(JSON.parse(line), { __manifest: manifest })); }
    catch (e) { errors.push({ type: "bad-json", manifest }); }
  }
}
const ids = new Map();
const urls = new Map();
const referenced = new Set();
let missing = 0, zero = 0, hashBad = 0, ok = 0;
for (const entry of entries) {
  const id = entry.id || "";
  if (id) {
    if (ids.has(id)) errors.push({ type: "dup-id", id, a: ids.get(id), b: entry.__manifest });
    else ids.set(id, entry.__manifest);
  }
  const url = String(entry.url || "").replace(/[?#].*$/, "").replace(/\/+$/, "");
  if (url) {
    if (urls.has(url)) errors.push({ type: "dup-url", url, a: urls.get(url), b: entry.__manifest });
    else urls.set(url, entry.__manifest);
  }
  const file = String(entry.file || "").replace(/\\/g, "/");
  referenced.add(path.resolve(file));
  if (!existsSync(file)) { missing += 1; errors.push({ type: "missing-file", file, manifest: entry.__manifest }); continue; }
  const stat = statSync(file);
  if (stat.size === 0) { zero += 1; errors.push({ type: "zero-byte", file }); continue; }
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (entry.hash && hash !== entry.hash) { hashBad += 1; errors.push({ type: "hash-mismatch", file }); }
  else ok += 1;
}
const corpusFiles = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full);
    else if (name.endsWith(".md")) corpusFiles.push(path.resolve(full));
  }
}
walk(path.join(KNOW, "corpus"));
const orphans = corpusFiles.filter((file) => !referenced.has(file));
let indexCount = null;
try {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync("knowledge/index.sqlite");
  indexCount = db.prepare("SELECT COUNT(*) AS n FROM docs").get().n;
  db.close();
} catch (error) { indexCount = "error: " + error.message; }
const summary = {
  builtAt: new Date().toISOString(),
  manifests,
  manifestLines: entries.length,
  verified: ok,
  missing,
  zero,
  hashBad,
  errors: errors.slice(0, 50),
  errorCount: errors.length,
  corpusFiles: corpusFiles.length,
  orphanCount: orphans.length,
  orphans: orphans.slice(0, 50),
  indexCount,
  byManifest: manifests.map((m) => ({ manifest: m, lines: entries.filter((e) => e.__manifest === m).length })),
};
writeFileSync(path.join(KNOW, "integrity.json"), JSON.stringify(summary, null, 2) + "\n");
const lines = ["# 语料完整性审计", "", "> " + summary.builtAt, "", "| 项 | 值 |", "|---|---:|", "| manifest 条目 | " + summary.manifestLines + " |", "| 文件/哈希通过 | " + summary.verified + " |", "| 缺失/零字节/哈希不符 | " + missing + " / " + zero + " / " + hashBad + " |", "| corpus .md 文件 | " + summary.corpusFiles + " |", "| 未被 manifest 引用的孤儿文件 | " + summary.orphanCount + " |", "| SQLite docs | " + summary.indexCount + " |", ""];
lines.push("## 按 manifest");
for (const row of summary.byManifest) lines.push("- " + row.manifest + ": " + row.lines);
lines.push("", "## 错误（最多 50）");
if (!errors.length) lines.push("- 无");
for (const e of errors.slice(0, 50)) lines.push("- " + JSON.stringify(e));
lines.push("", "## 孤儿文件（最多 50）");
if (!orphans.length) lines.push("- 无");
for (const o of orphans.slice(0, 50)) lines.push("- " + path.relative(process.cwd(), o).replace(/\\/g, "/"));
writeFileSync(path.join(KNOW, "INTEGRITY.md"), lines.join("\n") + "\n");
console.log(JSON.stringify(summary, null, 2));
