#!/usr/bin/env node
// knowledge/build-index.mjs - build knowledge/index.sqlite from manifest*.jsonl.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
}

function stripFrontmatter(text) {
  if (!text.startsWith("---")) return text;
  const end = text.indexOf("\n---", 3);
  if (end === -1) return text;
  return text.slice(end + 4).replace(/^\s+/, "");
}

function manifests() {
  const dir = "knowledge";
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /^manifest.*\.jsonl$/.test(name))
    .map((name) => path.join(dir, name));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const dbPath = path.resolve(args.out || "knowledge/index.sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA busy_timeout=10000");
  db.exec("PRAGMA journal_mode=WAL");
  db.exec("DROP TABLE IF EXISTS docs_fts");
  db.exec("DROP TABLE IF EXISTS docs");
  db.exec("PRAGMA synchronous=NORMAL");
  db.exec("CREATE TABLE docs (id TEXT PRIMARY KEY, source TEXT, namespace TEXT, engine TEXT, url TEXT, path TEXT, title TEXT, version TEXT, updated_at TEXT, fetched_at TEXT, chars INTEGER, hash TEXT, file TEXT, body TEXT)");
  let tokenizer = "trigram";
  try {
    db.exec("CREATE VIRTUAL TABLE docs_fts USING fts5(id UNINDEXED, title, body, tokenize='trigram')");
  } catch (error) {
    tokenizer = "unicode61";
    db.exec("CREATE VIRTUAL TABLE docs_fts USING fts5(id UNINDEXED, title, body, tokenize='unicode61')");
  }
  db.exec("CREATE INDEX idx_docs_namespace ON docs(namespace)");
  db.exec("CREATE INDEX idx_docs_engine ON docs(engine)");
  const entries = new Map();
  const readErrors = [];
  for (const manifest of manifests()) {
    const lines = readFileSync(manifest, "utf8").split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line);
        if (entry && entry.id && entry.file) entries.set(entry.id, entry);
      } catch (error) { readErrors.push(manifest + ": " + error.message); }
    }
  }
  const insertDoc = db.prepare("INSERT OR REPLACE INTO docs (id, source, namespace, engine, url, path, title, version, updated_at, fetched_at, chars, hash, file, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  const insertFts = db.prepare("INSERT INTO docs_fts (id, title, body) VALUES (?, ?, ?)");
  const missing = [];
  let inserted = 0;
  db.exec("BEGIN");
  for (const entry of entries.values()) {
    const file = path.resolve(process.cwd(), entry.file);
    if (!existsSync(file)) { missing.push(entry.file); continue; }
    const body = stripFrontmatter(readFileSync(file, "utf8"));
    insertDoc.run(entry.id, entry.source || "", entry.namespace || "", entry.engine || "", entry.url || "", entry.path || "", entry.title || "", entry.version || "", entry.updated_at || "", entry.fetched_at || "", body.length, entry.hash || "", entry.file, body);
    insertFts.run(entry.id, entry.title || "", body);
    inserted += 1;
  }
  db.exec("COMMIT");
  const total = db.prepare("SELECT COUNT(*) AS n FROM docs").get().n;
  const byNamespace = db.prepare("SELECT namespace, COUNT(*) AS n FROM docs GROUP BY namespace ORDER BY n DESC").all();
  const byEngine = db.prepare("SELECT engine, COUNT(*) AS n FROM docs GROUP BY engine ORDER BY n DESC").all();
  const summary = { builtAt: new Date().toISOString(), db: path.relative(process.cwd(), dbPath).replace(/\\/g, "/"), tokenizer, manifests: manifests(), inserted, total, byNamespace, byEngine, missing, readErrors };
  writeFileSync("knowledge/index.json", JSON.stringify(summary, null, 2) + "\n");
  db.close();
  console.log(JSON.stringify(summary, null, 2));
}

main();
