#!/usr/bin/env node
// knowledge/export-link-catalog.mjs - export URL/title metadata only (no body, no local paths).
import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const DIR = "knowledge";
const OUT_DIR = "knowledge/catalog";
const FIELDS = ["id", "source", "namespace", "engine", "title", "version", "url", "path", "chars", "hash", "fetched_at"];
function main() {
  if (!existsSync(DIR)) throw new Error("knowledge/ not found");
  const manifests = readdirSync(DIR).filter((n) => /^manifest.*\.jsonl$/.test(n)).map((n) => path.join(DIR, n));
  const byId = new Map();
  for (const manifest of manifests) {
    for (const line of readFileSync(manifest, "utf8").split(/\r?\n/)) {
      if (!line.trim()) continue;
      let e;
      try { e = JSON.parse(line); } catch { continue; }
      if (!e || !e.id || !e.url) continue;
      const item = {};
      for (const k of FIELDS) item[k] = e[k] == null ? "" : e[k];
      byId.set(e.id, item);
    }
  }
  const rows = [...byId.values()].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(path.join(OUT_DIR, "links.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const byNamespace = {};
  const bySource = {};
  for (const r of rows) {
    byNamespace[r.namespace || "unknown"] = (byNamespace[r.namespace || "unknown"] || 0) + 1;
    bySource[r.source || "unknown"] = (bySource[r.source || "unknown"] || 0) + 1;
  }
  const stats = { generatedAt: new Date().toISOString(), total: rows.length, byNamespace, bySource, note: "URL/title metadata only; full text is not included and remains subject to upstream licenses." };
  writeFileSync(path.join(OUT_DIR, "stats.json"), JSON.stringify(stats, null, 2) + "\n");
  console.log(JSON.stringify(stats, null, 2));
}
main();
